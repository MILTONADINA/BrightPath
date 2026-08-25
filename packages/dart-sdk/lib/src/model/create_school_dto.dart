//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_school_dto.g.dart';

/// CreateSchoolDto
///
/// Properties:
/// * [name] - School name
/// * [address] - School address
/// * [phone] - School phone number
/// * [email] - School email address
/// * [type] - School type (e.g. primary, secondary)
@BuiltValue()
abstract class CreateSchoolDto
    implements Built<CreateSchoolDto, CreateSchoolDtoBuilder> {
  /// School name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// School address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// School phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// School email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// School type (e.g. primary, secondary)
  @BuiltValueField(wireName: r'type')
  String? get type;

  CreateSchoolDto._();

  factory CreateSchoolDto([void updates(CreateSchoolDtoBuilder b)]) =
      _$CreateSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSchoolDto> get serializer =>
      _$CreateSchoolDtoSerializer();
}

class _$CreateSchoolDtoSerializer
    implements PrimitiveSerializer<CreateSchoolDto> {
  @override
  final Iterable<Type> types = const [CreateSchoolDto, _$CreateSchoolDto];

  @override
  final String wireName = r'CreateSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSchoolDto object, {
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
    required CreateSchoolDtoBuilder result,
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
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.address = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSchoolDtoBuilder();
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
