//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_alumni_dto.g.dart';

/// CreateAlumniDto
///
/// Properties:
/// * [studentId] - Student ID to associate
/// * [graduationYear] - Graduation year
/// * [currentEmail] - Current email address
/// * [currentPhone] - Current phone number
/// * [isContactable] - Whether alumnus is contactable
@BuiltValue()
abstract class CreateAlumniDto
    implements Built<CreateAlumniDto, CreateAlumniDtoBuilder> {
  /// Student ID to associate
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Graduation year
  @BuiltValueField(wireName: r'graduation_year')
  num get graduationYear;

  /// Current email address
  @BuiltValueField(wireName: r'current_email')
  String? get currentEmail;

  /// Current phone number
  @BuiltValueField(wireName: r'current_phone')
  String? get currentPhone;

  /// Whether alumnus is contactable
  @BuiltValueField(wireName: r'is_contactable')
  bool? get isContactable;

  CreateAlumniDto._();

  factory CreateAlumniDto([void updates(CreateAlumniDtoBuilder b)]) =
      _$CreateAlumniDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAlumniDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAlumniDto> get serializer =>
      _$CreateAlumniDtoSerializer();
}

class _$CreateAlumniDtoSerializer
    implements PrimitiveSerializer<CreateAlumniDto> {
  @override
  final Iterable<Type> types = const [CreateAlumniDto, _$CreateAlumniDto];

  @override
  final String wireName = r'CreateAlumniDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAlumniDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'graduation_year';
    yield serializers.serialize(
      object.graduationYear,
      specifiedType: const FullType(num),
    );
    if (object.currentEmail != null) {
      yield r'current_email';
      yield serializers.serialize(
        object.currentEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.currentPhone != null) {
      yield r'current_phone';
      yield serializers.serialize(
        object.currentPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.isContactable != null) {
      yield r'is_contactable';
      yield serializers.serialize(
        object.isContactable,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAlumniDto object, {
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
    required CreateAlumniDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'graduation_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graduationYear = valueDes;
          break;
        case r'current_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentEmail = valueDes;
          break;
        case r'current_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPhone = valueDes;
          break;
        case r'is_contactable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isContactable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAlumniDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAlumniDtoBuilder();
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
