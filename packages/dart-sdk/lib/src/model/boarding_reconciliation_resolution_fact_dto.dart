//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_resolution_fact_dto.g.dart';

/// BoardingReconciliationResolutionFactDto
///
/// Properties:
/// * [id]
/// * [itemId] - Reconciliation item id
/// * [itemSource]
/// * [version] - Item version after this resolution
/// * [resolution]
/// * [closesItem] - True when the item is no longer listed as open
/// * [resolvedBy]
/// * [resolvedAt]
/// * [intentId]
@BuiltValue()
abstract class BoardingReconciliationResolutionFactDto
    implements
        Built<
          BoardingReconciliationResolutionFactDto,
          BoardingReconciliationResolutionFactDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Reconciliation item id
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'item_source')
  BoardingReconciliationResolutionFactDtoItemSourceEnum get itemSource;
  // enum itemSourceEnum {  OCCUPANCY_OBSERVATION,  RETURN_DISCREPANCY,  OVERDUE_RETURN,  };

  /// Item version after this resolution
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'resolution')
  BoardingReconciliationResolutionFactDtoResolutionEnum get resolution;
  // enum resolutionEnum {  CONFIRMED_PRESENT,  CONFIRMED_ELSEWHERE_BY_PROCEDURE,  ESCALATED_TO_PHYSICAL_PROCEDURE,  };

  /// True when the item is no longer listed as open
  @BuiltValueField(wireName: r'closes_item')
  bool get closesItem;

  @BuiltValueField(wireName: r'resolved_by')
  String get resolvedBy;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime get resolvedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  BoardingReconciliationResolutionFactDto._();

  factory BoardingReconciliationResolutionFactDto([
    void updates(BoardingReconciliationResolutionFactDtoBuilder b),
  ]) = _$BoardingReconciliationResolutionFactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationResolutionFactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationResolutionFactDto> get serializer =>
      _$BoardingReconciliationResolutionFactDtoSerializer();
}

class _$BoardingReconciliationResolutionFactDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationResolutionFactDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationResolutionFactDto,
    _$BoardingReconciliationResolutionFactDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationResolutionFactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationResolutionFactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'item_source';
    yield serializers.serialize(
      object.itemSource,
      specifiedType: const FullType(
        BoardingReconciliationResolutionFactDtoItemSourceEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'resolution';
    yield serializers.serialize(
      object.resolution,
      specifiedType: const FullType(
        BoardingReconciliationResolutionFactDtoResolutionEnum,
      ),
    );
    yield r'closes_item';
    yield serializers.serialize(
      object.closesItem,
      specifiedType: const FullType(bool),
    );
    yield r'resolved_by';
    yield serializers.serialize(
      object.resolvedBy,
      specifiedType: const FullType(String),
    );
    yield r'resolved_at';
    yield serializers.serialize(
      object.resolvedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationResolutionFactDto object, {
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
    required BoardingReconciliationResolutionFactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'item_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationResolutionFactDtoItemSourceEnum,
                    ),
                  )
                  as BoardingReconciliationResolutionFactDtoItemSourceEnum;
          result.itemSource = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationResolutionFactDtoResolutionEnum,
                    ),
                  )
                  as BoardingReconciliationResolutionFactDtoResolutionEnum;
          result.resolution = valueDes;
          break;
        case r'closes_item':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.closesItem = valueDes;
          break;
        case r'resolved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolvedBy = valueDes;
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.resolvedAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReconciliationResolutionFactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationResolutionFactDtoBuilder();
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

class BoardingReconciliationResolutionFactDtoItemSourceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OCCUPANCY_OBSERVATION')
  static const BoardingReconciliationResolutionFactDtoItemSourceEnum
  OCCUPANCY_OBSERVATION =
      _$boardingReconciliationResolutionFactDtoItemSourceEnum_OCCUPANCY_OBSERVATION;
  @BuiltValueEnumConst(wireName: r'RETURN_DISCREPANCY')
  static const BoardingReconciliationResolutionFactDtoItemSourceEnum
  RETURN_DISCREPANCY =
      _$boardingReconciliationResolutionFactDtoItemSourceEnum_RETURN_DISCREPANCY;
  @BuiltValueEnumConst(wireName: r'OVERDUE_RETURN')
  static const BoardingReconciliationResolutionFactDtoItemSourceEnum
  OVERDUE_RETURN =
      _$boardingReconciliationResolutionFactDtoItemSourceEnum_OVERDUE_RETURN;

  static Serializer<BoardingReconciliationResolutionFactDtoItemSourceEnum>
  get serializer =>
      _$boardingReconciliationResolutionFactDtoItemSourceEnumSerializer;

  const BoardingReconciliationResolutionFactDtoItemSourceEnum._(String name)
    : super(name);

  static BuiltSet<BoardingReconciliationResolutionFactDtoItemSourceEnum>
  get values => _$boardingReconciliationResolutionFactDtoItemSourceEnumValues;
  static BoardingReconciliationResolutionFactDtoItemSourceEnum valueOf(
    String name,
  ) => _$boardingReconciliationResolutionFactDtoItemSourceEnumValueOf(name);
}

class BoardingReconciliationResolutionFactDtoResolutionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED_PRESENT')
  static const BoardingReconciliationResolutionFactDtoResolutionEnum
  CONFIRMED_PRESENT =
      _$boardingReconciliationResolutionFactDtoResolutionEnum_CONFIRMED_PRESENT;
  @BuiltValueEnumConst(wireName: r'CONFIRMED_ELSEWHERE_BY_PROCEDURE')
  static const BoardingReconciliationResolutionFactDtoResolutionEnum
  CONFIRMED_ELSEWHERE_BY_PROCEDURE =
      _$boardingReconciliationResolutionFactDtoResolutionEnum_CONFIRMED_ELSEWHERE_BY_PROCEDURE;
  @BuiltValueEnumConst(wireName: r'ESCALATED_TO_PHYSICAL_PROCEDURE')
  static const BoardingReconciliationResolutionFactDtoResolutionEnum
  ESCALATED_TO_PHYSICAL_PROCEDURE =
      _$boardingReconciliationResolutionFactDtoResolutionEnum_ESCALATED_TO_PHYSICAL_PROCEDURE;

  static Serializer<BoardingReconciliationResolutionFactDtoResolutionEnum>
  get serializer =>
      _$boardingReconciliationResolutionFactDtoResolutionEnumSerializer;

  const BoardingReconciliationResolutionFactDtoResolutionEnum._(String name)
    : super(name);

  static BuiltSet<BoardingReconciliationResolutionFactDtoResolutionEnum>
  get values => _$boardingReconciliationResolutionFactDtoResolutionEnumValues;
  static BoardingReconciliationResolutionFactDtoResolutionEnum valueOf(
    String name,
  ) => _$boardingReconciliationResolutionFactDtoResolutionEnumValueOf(name);
}
