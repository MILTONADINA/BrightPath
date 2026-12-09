//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_faculty_version_create_dto.g.dart';

/// InstitutionModelFacultyVersionCreateDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionId] - The version this draft supersedes. Omit only for the first version; a stale base answers 409 TERTIARY.VERSION.CONFLICT.
/// * [facultyName]
/// * [facultyCode]
/// * [description]
@BuiltValue()
abstract class InstitutionModelFacultyVersionCreateDto
    implements
        Built<
          InstitutionModelFacultyVersionCreateDto,
          InstitutionModelFacultyVersionCreateDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The version this draft supersedes. Omit only for the first version; a stale base answers 409 TERTIARY.VERSION.CONFLICT.
  @BuiltValueField(wireName: r'base_version_id')
  String? get baseVersionId;

  @BuiltValueField(wireName: r'faculty_name')
  String get facultyName;

  @BuiltValueField(wireName: r'faculty_code')
  String get facultyCode;

  @BuiltValueField(wireName: r'description')
  String? get description;

  InstitutionModelFacultyVersionCreateDto._();

  factory InstitutionModelFacultyVersionCreateDto([
    void updates(InstitutionModelFacultyVersionCreateDtoBuilder b),
  ]) = _$InstitutionModelFacultyVersionCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelFacultyVersionCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelFacultyVersionCreateDto> get serializer =>
      _$InstitutionModelFacultyVersionCreateDtoSerializer();
}

class _$InstitutionModelFacultyVersionCreateDtoSerializer
    implements PrimitiveSerializer<InstitutionModelFacultyVersionCreateDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelFacultyVersionCreateDto,
    _$InstitutionModelFacultyVersionCreateDto,
  ];

  @override
  final String wireName = r'InstitutionModelFacultyVersionCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelFacultyVersionCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersionId != null) {
      yield r'base_version_id';
      yield serializers.serialize(
        object.baseVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'faculty_name';
    yield serializers.serialize(
      object.facultyName,
      specifiedType: const FullType(String),
    );
    yield r'faculty_code';
    yield serializers.serialize(
      object.facultyCode,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelFacultyVersionCreateDto object, {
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
    required InstitutionModelFacultyVersionCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.baseVersionId = valueDes;
          break;
        case r'faculty_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyName = valueDes;
          break;
        case r'faculty_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyCode = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelFacultyVersionCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelFacultyVersionCreateDtoBuilder();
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
