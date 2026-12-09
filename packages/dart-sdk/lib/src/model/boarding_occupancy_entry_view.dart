//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_occupancy_entry_view.g.dart';

/// BoardingOccupancyEntryView
///
/// Properties:
/// * [bedAllocationId]
/// * [learnerId]
/// * [physicalState]
/// * [location]
/// * [observedAt]
/// * [observedBy]
@BuiltValue()
abstract class BoardingOccupancyEntryView
    implements
        Built<BoardingOccupancyEntryView, BoardingOccupancyEntryViewBuilder> {
  @BuiltValueField(wireName: r'bed_allocation_id')
  String get bedAllocationId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'physical_state')
  BoardingOccupancyEntryViewPhysicalStateEnum get physicalState;
  // enum physicalStateEnum {  PRESENT,  ABSENT,  NOT_RECORDED,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'observed_at')
  DateTime? get observedAt;

  @BuiltValueField(wireName: r'observed_by')
  String? get observedBy;

  BoardingOccupancyEntryView._();

  factory BoardingOccupancyEntryView([
    void updates(BoardingOccupancyEntryViewBuilder b),
  ]) = _$BoardingOccupancyEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingOccupancyEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingOccupancyEntryView> get serializer =>
      _$BoardingOccupancyEntryViewSerializer();
}

class _$BoardingOccupancyEntryViewSerializer
    implements PrimitiveSerializer<BoardingOccupancyEntryView> {
  @override
  final Iterable<Type> types = const [
    BoardingOccupancyEntryView,
    _$BoardingOccupancyEntryView,
  ];

  @override
  final String wireName = r'BoardingOccupancyEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingOccupancyEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'bed_allocation_id';
    yield serializers.serialize(
      object.bedAllocationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'physical_state';
    yield serializers.serialize(
      object.physicalState,
      specifiedType: const FullType(
        BoardingOccupancyEntryViewPhysicalStateEnum,
      ),
    );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'observed_at';
    yield object.observedAt == null
        ? null
        : serializers.serialize(
            object.observedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'observed_by';
    yield object.observedBy == null
        ? null
        : serializers.serialize(
            object.observedBy,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingOccupancyEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required BoardingOccupancyEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bed_allocation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bedAllocationId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'physical_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingOccupancyEntryViewPhysicalStateEnum,
                    ),
                  )
                  as BoardingOccupancyEntryViewPhysicalStateEnum;
          result.physicalState = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.observedAt = valueDes;
          break;
        case r'observed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.observedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingOccupancyEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingOccupancyEntryViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class BoardingOccupancyEntryViewPhysicalStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const BoardingOccupancyEntryViewPhysicalStateEnum PRESENT =
      _$boardingOccupancyEntryViewPhysicalStateEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const BoardingOccupancyEntryViewPhysicalStateEnum ABSENT =
      _$boardingOccupancyEntryViewPhysicalStateEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'NOT_RECORDED')
  static const BoardingOccupancyEntryViewPhysicalStateEnum NOT_RECORDED =
      _$boardingOccupancyEntryViewPhysicalStateEnum_NOT_RECORDED;

  static Serializer<BoardingOccupancyEntryViewPhysicalStateEnum>
  get serializer => _$boardingOccupancyEntryViewPhysicalStateEnumSerializer;

  const BoardingOccupancyEntryViewPhysicalStateEnum._(String name)
    : super(name);

  static BuiltSet<BoardingOccupancyEntryViewPhysicalStateEnum> get values =>
      _$boardingOccupancyEntryViewPhysicalStateEnumValues;
  static BoardingOccupancyEntryViewPhysicalStateEnum valueOf(String name) =>
      _$boardingOccupancyEntryViewPhysicalStateEnumValueOf(name);
}
