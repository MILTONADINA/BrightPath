//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_institution_dto.g.dart';

/// CreateInstitutionDto
///
/// Properties:
/// * [name] - Institution name
/// * [slug] - URL-friendly slug for the institution
/// * [adminEmail] - Admin email address
/// * [adminName] - Admin full name
/// * [planId] - Subscription plan ID
@BuiltValue()
abstract class CreateInstitutionDto
    implements Built<CreateInstitutionDto, CreateInstitutionDtoBuilder> {
  /// Institution name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// URL-friendly slug for the institution
  @BuiltValueField(wireName: r'slug')
  String? get slug;

  /// Admin email address
  @BuiltValueField(wireName: r'admin_email')
  String get adminEmail;

  /// Admin full name
  @BuiltValueField(wireName: r'admin_name')
  String get adminName;

  /// Subscription plan ID
  @BuiltValueField(wireName: r'plan_id')
  String? get planId;

  CreateInstitutionDto._();

  factory CreateInstitutionDto([void updates(CreateInstitutionDtoBuilder b)]) =
      _$CreateInstitutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInstitutionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInstitutionDto> get serializer =>
      _$CreateInstitutionDtoSerializer();
}

class _$CreateInstitutionDtoSerializer
    implements PrimitiveSerializer<CreateInstitutionDto> {
  @override
  final Iterable<Type> types = const [
    CreateInstitutionDto,
    _$CreateInstitutionDto,
  ];

  @override
  final String wireName = r'CreateInstitutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInstitutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.slug != null) {
      yield r'slug';
      yield serializers.serialize(
        object.slug,
        specifiedType: const FullType(String),
      );
    }
    yield r'admin_email';
    yield serializers.serialize(
      object.adminEmail,
      specifiedType: const FullType(String),
    );
    yield r'admin_name';
    yield serializers.serialize(
      object.adminName,
      specifiedType: const FullType(String),
    );
    if (object.planId != null) {
      yield r'plan_id';
      yield serializers.serialize(
        object.planId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInstitutionDto object, {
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
    required CreateInstitutionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'slug':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slug = valueDes;
          break;
        case r'admin_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.adminEmail = valueDes;
          break;
        case r'admin_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.adminName = valueDes;
          break;
        case r'plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInstitutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInstitutionDtoBuilder();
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
