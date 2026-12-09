//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_exception_list_item_dto.g.dart';

/// TimetableVersionExceptionListItemDto
///
/// Properties:
/// * [id]
/// * [versionId] - The draft the exception was recorded on
/// * [slotNoA]
/// * [slotNoB]
/// * [cohortId]
/// * [reviewerId]
/// * [reason]
/// * [offeringVersions] - Exact offering versions the exception was bound to
/// * [policyVersionId]
/// * [accommodationVersion]
/// * [expiresAt]
/// * [createdAt]
/// * [status]
@BuiltValue()
abstract class TimetableVersionExceptionListItemDto
    implements
        Built<
          TimetableVersionExceptionListItemDto,
          TimetableVersionExceptionListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// The draft the exception was recorded on
  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'slot_no_a')
  num get slotNoA;

  @BuiltValueField(wireName: r'slot_no_b')
  num get slotNoB;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'reviewer_id')
  String get reviewerId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Exact offering versions the exception was bound to
  @BuiltValueField(wireName: r'offering_versions')
  BuiltList<String> get offeringVersions;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'accommodation_version')
  num get accommodationVersion;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'status')
  TimetableVersionExceptionListItemDtoStatusEnum get status;
  // enum statusEnum {  active,  expired,  stale,  };

  TimetableVersionExceptionListItemDto._();

  factory TimetableVersionExceptionListItemDto([
    void updates(TimetableVersionExceptionListItemDtoBuilder b),
  ]) = _$TimetableVersionExceptionListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionExceptionListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionExceptionListItemDto> get serializer =>
      _$TimetableVersionExceptionListItemDtoSerializer();
}

class _$TimetableVersionExceptionListItemDtoSerializer
    implements PrimitiveSerializer<TimetableVersionExceptionListItemDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionExceptionListItemDto,
    _$TimetableVersionExceptionListItemDto,
  ];

  @override
  final String wireName = r'TimetableVersionExceptionListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionExceptionListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'slot_no_a';
    yield serializers.serialize(
      object.slotNoA,
      specifiedType: const FullType(num),
    );
    yield r'slot_no_b';
    yield serializers.serialize(
      object.slotNoB,
      specifiedType: const FullType(num),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_id';
    yield serializers.serialize(
      object.reviewerId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'offering_versions';
    yield serializers.serialize(
      object.offeringVersions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'accommodation_version';
    yield serializers.serialize(
      object.accommodationVersion,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TimetableVersionExceptionListItemDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionExceptionListItemDto object, {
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
    required TimetableVersionExceptionListItemDtoBuilder result,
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
        case r'version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionId = valueDes;
          break;
        case r'slot_no_a':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.slotNoA = valueDes;
          break;
        case r'slot_no_b':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.slotNoB = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'offering_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.offeringVersions.replace(valueDes);
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'accommodation_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.accommodationVersion = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionExceptionListItemDtoStatusEnum,
                    ),
                  )
                  as TimetableVersionExceptionListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionExceptionListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionExceptionListItemDtoBuilder();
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

class TimetableVersionExceptionListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const TimetableVersionExceptionListItemDtoStatusEnum active =
      _$timetableVersionExceptionListItemDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'expired')
  static const TimetableVersionExceptionListItemDtoStatusEnum expired =
      _$timetableVersionExceptionListItemDtoStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'stale')
  static const TimetableVersionExceptionListItemDtoStatusEnum stale =
      _$timetableVersionExceptionListItemDtoStatusEnum_stale;

  static Serializer<TimetableVersionExceptionListItemDtoStatusEnum>
  get serializer => _$timetableVersionExceptionListItemDtoStatusEnumSerializer;

  const TimetableVersionExceptionListItemDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TimetableVersionExceptionListItemDtoStatusEnum> get values =>
      _$timetableVersionExceptionListItemDtoStatusEnumValues;
  static TimetableVersionExceptionListItemDtoStatusEnum valueOf(String name) =>
      _$timetableVersionExceptionListItemDtoStatusEnumValueOf(name);
}
