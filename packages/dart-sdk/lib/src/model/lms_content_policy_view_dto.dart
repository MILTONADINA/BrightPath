//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_content_policy_view_dto.g.dart';

/// LmsContentPolicyViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [categories]
/// * [locales]
/// * [descriptionMinChars]
/// * [descriptionMaxChars]
/// * [reviewSeparationRequired]
/// * [createdAt]
@BuiltValue()
abstract class LmsContentPolicyViewDto
    implements Built<LmsContentPolicyViewDto, LmsContentPolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'categories')
  BuiltList<String> get categories;

  @BuiltValueField(wireName: r'locales')
  BuiltList<String> get locales;

  @BuiltValueField(wireName: r'description_min_chars')
  num get descriptionMinChars;

  @BuiltValueField(wireName: r'description_max_chars')
  num get descriptionMaxChars;

  @BuiltValueField(wireName: r'review_separation_required')
  bool get reviewSeparationRequired;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsContentPolicyViewDto._();

  factory LmsContentPolicyViewDto([
    void updates(LmsContentPolicyViewDtoBuilder b),
  ]) = _$LmsContentPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsContentPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsContentPolicyViewDto> get serializer =>
      _$LmsContentPolicyViewDtoSerializer();
}

class _$LmsContentPolicyViewDtoSerializer
    implements PrimitiveSerializer<LmsContentPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsContentPolicyViewDto,
    _$LmsContentPolicyViewDto,
  ];

  @override
  final String wireName = r'LmsContentPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsContentPolicyViewDto object, {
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
    yield r'categories';
    yield serializers.serialize(
      object.categories,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'locales';
    yield serializers.serialize(
      object.locales,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'description_min_chars';
    yield serializers.serialize(
      object.descriptionMinChars,
      specifiedType: const FullType(num),
    );
    yield r'description_max_chars';
    yield serializers.serialize(
      object.descriptionMaxChars,
      specifiedType: const FullType(num),
    );
    yield r'review_separation_required';
    yield serializers.serialize(
      object.reviewSeparationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsContentPolicyViewDto object, {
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
    required LmsContentPolicyViewDtoBuilder result,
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
        case r'categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.categories.replace(valueDes);
          break;
        case r'locales':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.locales.replace(valueDes);
          break;
        case r'description_min_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.descriptionMinChars = valueDes;
          break;
        case r'description_max_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.descriptionMaxChars = valueDes;
          break;
        case r'review_separation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewSeparationRequired = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsContentPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsContentPolicyViewDtoBuilder();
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
