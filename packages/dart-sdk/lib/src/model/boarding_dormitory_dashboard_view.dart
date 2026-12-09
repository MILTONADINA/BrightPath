//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_physical_state_counts_view.dart';
import 'package:brightpath_api/src/model/boarding_dormitory_dashboard_counts_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_dormitory_dashboard_view.g.dart';

/// BoardingDormitoryDashboardView
///
/// Properties:
/// * [dormitoryId]
/// * [name]
/// * [notice]
/// * [counts]
/// * [physicalStateCounts]
@BuiltValue()
abstract class BoardingDormitoryDashboardView
    implements
        Built<
          BoardingDormitoryDashboardView,
          BoardingDormitoryDashboardViewBuilder
        > {
  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'notice')
  String get notice;

  @BuiltValueField(wireName: r'counts')
  BoardingDormitoryDashboardCountsView get counts;

  @BuiltValueField(wireName: r'physical_state_counts')
  BoardingPhysicalStateCountsView get physicalStateCounts;

  BoardingDormitoryDashboardView._();

  factory BoardingDormitoryDashboardView([
    void updates(BoardingDormitoryDashboardViewBuilder b),
  ]) = _$BoardingDormitoryDashboardView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingDormitoryDashboardViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingDormitoryDashboardView> get serializer =>
      _$BoardingDormitoryDashboardViewSerializer();
}

class _$BoardingDormitoryDashboardViewSerializer
    implements PrimitiveSerializer<BoardingDormitoryDashboardView> {
  @override
  final Iterable<Type> types = const [
    BoardingDormitoryDashboardView,
    _$BoardingDormitoryDashboardView,
  ];

  @override
  final String wireName = r'BoardingDormitoryDashboardView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingDormitoryDashboardView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(BoardingDormitoryDashboardCountsView),
    );
    yield r'physical_state_counts';
    yield serializers.serialize(
      object.physicalStateCounts,
      specifiedType: const FullType(BoardingPhysicalStateCountsView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingDormitoryDashboardView object, {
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
    required BoardingDormitoryDashboardViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingDormitoryDashboardCountsView,
                    ),
                  )
                  as BoardingDormitoryDashboardCountsView;
          result.counts.replace(valueDes);
          break;
        case r'physical_state_counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingPhysicalStateCountsView,
                    ),
                  )
                  as BoardingPhysicalStateCountsView;
          result.physicalStateCounts.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingDormitoryDashboardView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingDormitoryDashboardViewBuilder();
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
