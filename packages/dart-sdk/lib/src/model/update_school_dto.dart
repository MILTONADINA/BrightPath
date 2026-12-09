//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_school_dto.g.dart';

/// UpdateSchoolDto
///
/// Properties:
/// * [name] - School name
/// * [address] - School address
/// * [phone] - School phone number
/// * [email] - School email address
/// * [type] - School type
/// * [isActive] - Whether the school is active
@BuiltValue()
abstract class UpdateSchoolDto
    implements Built<UpdateSchoolDto, UpdateSchoolDtoBuilder> {
  /// School name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// School address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// School phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// School email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// School type
  @BuiltValueField(wireName: r'type')
  String? get type;

  /// Whether the school is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateSchoolDto._();

  factory UpdateSchoolDto([void updates(UpdateSchoolDtoBuilder b)]) =
      _$UpdateSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSchoolDto> get serializer =>
      _$UpdateSchoolDtoSerializer();
}

class _$UpdateSchoolDtoSerializer
    implements PrimitiveSerializer<UpdateSchoolDto> {
  @override
  final Iterable<Type> types = const [UpdateSchoolDto, _$UpdateSchoolDto];

  @override
  final String wireName = r'UpdateSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSchoolDto object, {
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
    required UpdateSchoolDtoBuilder result,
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
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSchoolDtoBuilder();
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
