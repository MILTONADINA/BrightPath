//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_placement_list_item_dto.g.dart';

/// BoardingPlacementListItemDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [dormitoryId]
/// * [roomId]
/// * [bedNumber]
/// * [academicYearId]
/// * [status]
/// * [startDate]
/// * [endDate]
/// * [placementPolicyVersion]
/// * [placedBy]
/// * [createdAt]
/// * [physicalState] - Always NOT_RECORDED: a placement never proves physical presence or absence
@BuiltValue()
abstract class BoardingPlacementListItemDto
    implements
        Built<
          BoardingPlacementListItemDto,
          BoardingPlacementListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'room_id')
  String get roomId;

  @BuiltValueField(wireName: r'bed_number')
  String? get bedNumber;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'status')
  BoardingPlacementListItemDtoStatusEnum get status;
  // enum statusEnum {  RESERVED,  ACTIVE,  ENDED,  UNKNOWN,  };

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date? get endDate;

  @BuiltValueField(wireName: r'placement_policy_version')
  num? get placementPolicyVersion;

  @BuiltValueField(wireName: r'placed_by')
  String? get placedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Always NOT_RECORDED: a placement never proves physical presence or absence
  @BuiltValueField(wireName: r'physical_state')
  BoardingPlacementListItemDtoPhysicalStateEnum get physicalState;
  // enum physicalStateEnum {  NOT_RECORDED,  };

  BoardingPlacementListItemDto._();

  factory BoardingPlacementListItemDto([
    void updates(BoardingPlacementListItemDtoBuilder b),
  ]) = _$BoardingPlacementListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingPlacementListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingPlacementListItemDto> get serializer =>
      _$BoardingPlacementListItemDtoSerializer();
}

class _$BoardingPlacementListItemDtoSerializer
    implements PrimitiveSerializer<BoardingPlacementListItemDto> {
  @override
  final Iterable<Type> types = const [
    BoardingPlacementListItemDto,
    _$BoardingPlacementListItemDto,
  ];

  @override
  final String wireName = r'BoardingPlacementListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingPlacementListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'room_id';
    yield serializers.serialize(
      object.roomId,
      specifiedType: const FullType(String),
    );
    yield r'bed_number';
    yield object.bedNumber == null
        ? null
        : serializers.serialize(
            object.bedNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(BoardingPlacementListItemDtoStatusEnum),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'end_date';
    yield object.endDate == null
        ? null
        : serializers.serialize(
            object.endDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'placement_policy_version';
    yield object.placementPolicyVersion == null
        ? null
        : serializers.serialize(
            object.placementPolicyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'placed_by';
    yield object.placedBy == null
        ? null
        : serializers.serialize(
            object.placedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'physical_state';
    yield serializers.serialize(
      object.physicalState,
      specifiedType: const FullType(
        BoardingPlacementListItemDtoPhysicalStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingPlacementListItemDto object, {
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
    required BoardingPlacementListItemDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomId = valueDes;
          break;
        case r'bed_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bedNumber = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingPlacementListItemDtoStatusEnum,
                    ),
                  )
                  as BoardingPlacementListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.endDate = valueDes;
          break;
        case r'placement_policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.placementPolicyVersion = valueDes;
          break;
        case r'placed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.placedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'physical_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingPlacementListItemDtoPhysicalStateEnum,
                    ),
                  )
                  as BoardingPlacementListItemDtoPhysicalStateEnum;
          result.physicalState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingPlacementListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingPlacementListItemDtoBuilder();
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

class BoardingPlacementListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const BoardingPlacementListItemDtoStatusEnum RESERVED =
      _$boardingPlacementListItemDtoStatusEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const BoardingPlacementListItemDtoStatusEnum ACTIVE =
      _$boardingPlacementListItemDtoStatusEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'ENDED')
  static const BoardingPlacementListItemDtoStatusEnum ENDED =
      _$boardingPlacementListItemDtoStatusEnum_ENDED;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const BoardingPlacementListItemDtoStatusEnum UNKNOWN =
      _$boardingPlacementListItemDtoStatusEnum_UNKNOWN;

  static Serializer<BoardingPlacementListItemDtoStatusEnum> get serializer =>
      _$boardingPlacementListItemDtoStatusEnumSerializer;

  const BoardingPlacementListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<BoardingPlacementListItemDtoStatusEnum> get values =>
      _$boardingPlacementListItemDtoStatusEnumValues;
  static BoardingPlacementListItemDtoStatusEnum valueOf(String name) =>
      _$boardingPlacementListItemDtoStatusEnumValueOf(name);
}

class BoardingPlacementListItemDtoPhysicalStateEnum extends EnumClass {
  /// Always NOT_RECORDED: a placement never proves physical presence or absence
  @BuiltValueEnumConst(wireName: r'NOT_RECORDED')
  static const BoardingPlacementListItemDtoPhysicalStateEnum NOT_RECORDED =
      _$boardingPlacementListItemDtoPhysicalStateEnum_NOT_RECORDED;

  static Serializer<BoardingPlacementListItemDtoPhysicalStateEnum>
  get serializer => _$boardingPlacementListItemDtoPhysicalStateEnumSerializer;

  const BoardingPlacementListItemDtoPhysicalStateEnum._(String name)
    : super(name);

  static BuiltSet<BoardingPlacementListItemDtoPhysicalStateEnum> get values =>
      _$boardingPlacementListItemDtoPhysicalStateEnumValues;
  static BoardingPlacementListItemDtoPhysicalStateEnum valueOf(String name) =>
      _$boardingPlacementListItemDtoPhysicalStateEnumValueOf(name);
}
