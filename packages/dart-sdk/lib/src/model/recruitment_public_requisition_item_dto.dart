//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_public_requisition_item_dto.g.dart';

/// RecruitmentPublicRequisitionItemDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [purpose]
/// * [essentialCriteria]
/// * [location]
/// * [publishedAt]
@BuiltValue()
abstract class RecruitmentPublicRequisitionItemDto
    implements
        Built<
          RecruitmentPublicRequisitionItemDto,
          RecruitmentPublicRequisitionItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'essential_criteria')
  BuiltList<String> get essentialCriteria;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  RecruitmentPublicRequisitionItemDto._();

  factory RecruitmentPublicRequisitionItemDto([
    void updates(RecruitmentPublicRequisitionItemDtoBuilder b),
  ]) = _$RecruitmentPublicRequisitionItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentPublicRequisitionItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentPublicRequisitionItemDto> get serializer =>
      _$RecruitmentPublicRequisitionItemDtoSerializer();
}

class _$RecruitmentPublicRequisitionItemDtoSerializer
    implements PrimitiveSerializer<RecruitmentPublicRequisitionItemDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentPublicRequisitionItemDto,
    _$RecruitmentPublicRequisitionItemDto,
  ];

  @override
  final String wireName = r'RecruitmentPublicRequisitionItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentPublicRequisitionItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'essential_criteria';
    yield serializers.serialize(
      object.essentialCriteria,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.publishedAt != null) {
      yield r'published_at';
      yield serializers.serialize(
        object.publishedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentPublicRequisitionItemDto object, {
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
    required RecruitmentPublicRequisitionItemDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        case r'essential_criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.essentialCriteria.replace(valueDes);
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
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentPublicRequisitionItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentPublicRequisitionItemDtoBuilder();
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
