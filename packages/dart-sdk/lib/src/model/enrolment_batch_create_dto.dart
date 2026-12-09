//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrolment_batch_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_batch_create_dto.g.dart';

/// EnrolmentBatchCreateDto
///
/// Properties:
/// * [organizationId] - School (organization) the membership is created in
/// * [cohortVersionId] - Published cohort version (academic period is derived from it)
/// * [effectiveFrom] - Effective date of the membership (local calendar date, YYYY-MM-DD)
/// * [intentId] - Client intent id. Replaying the same intent returns the same membership; reusing it for different content is refused.
/// * [items]
@BuiltValue()
abstract class EnrolmentBatchCreateDto
    implements Built<EnrolmentBatchCreateDto, EnrolmentBatchCreateDtoBuilder> {
  /// School (organization) the membership is created in
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Published cohort version (academic period is derived from it)
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  /// Effective date of the membership (local calendar date, YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Client intent id. Replaying the same intent returns the same membership; reusing it for different content is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'items')
  BuiltList<EnrolmentBatchItemDto> get items;

  EnrolmentBatchCreateDto._();

  factory EnrolmentBatchCreateDto([
    void updates(EnrolmentBatchCreateDtoBuilder b),
  ]) = _$EnrolmentBatchCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentBatchCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentBatchCreateDto> get serializer =>
      _$EnrolmentBatchCreateDtoSerializer();
}

class _$EnrolmentBatchCreateDtoSerializer
    implements PrimitiveSerializer<EnrolmentBatchCreateDto> {
  @override
  final Iterable<Type> types = const [
    EnrolmentBatchCreateDto,
    _$EnrolmentBatchCreateDto,
  ];

  @override
  final String wireName = r'EnrolmentBatchCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentBatchCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(EnrolmentBatchItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentBatchCreateDto object, {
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
    required EnrolmentBatchCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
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
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EnrolmentBatchItemDto),
                    ]),
                  )
                  as BuiltList<EnrolmentBatchItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentBatchCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentBatchCreateDtoBuilder();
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
