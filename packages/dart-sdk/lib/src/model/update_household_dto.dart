//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_household_dto.g.dart';

/// UpdateHouseholdDto
///
/// Properties:
/// * [name]
/// * [primaryContactName]
/// * [primaryContactPhone]
/// * [primaryContactEmail]
/// * [address]
@BuiltValue()
abstract class UpdateHouseholdDto
    implements Built<UpdateHouseholdDto, UpdateHouseholdDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'primary_contact_name')
  String? get primaryContactName;

  @BuiltValueField(wireName: r'primary_contact_phone')
  String? get primaryContactPhone;

  @BuiltValueField(wireName: r'primary_contact_email')
  String? get primaryContactEmail;

  @BuiltValueField(wireName: r'address')
  String? get address;

  UpdateHouseholdDto._();

  factory UpdateHouseholdDto([void updates(UpdateHouseholdDtoBuilder b)]) =
      _$UpdateHouseholdDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateHouseholdDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateHouseholdDto> get serializer =>
      _$UpdateHouseholdDtoSerializer();
}

class _$UpdateHouseholdDtoSerializer
    implements PrimitiveSerializer<UpdateHouseholdDto> {
  @override
  final Iterable<Type> types = const [UpdateHouseholdDto, _$UpdateHouseholdDto];

  @override
  final String wireName = r'UpdateHouseholdDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateHouseholdDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.primaryContactName != null) {
      yield r'primary_contact_name';
      yield serializers.serialize(
        object.primaryContactName,
        specifiedType: const FullType(String),
      );
    }
    if (object.primaryContactPhone != null) {
      yield r'primary_contact_phone';
      yield serializers.serialize(
        object.primaryContactPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.primaryContactEmail != null) {
      yield r'primary_contact_email';
      yield serializers.serialize(
        object.primaryContactEmail,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateHouseholdDto object, {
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
    required UpdateHouseholdDtoBuilder result,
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
        case r'primary_contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.primaryContactName = valueDes;
          break;
        case r'primary_contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.primaryContactPhone = valueDes;
          break;
        case r'primary_contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.primaryContactEmail = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateHouseholdDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateHouseholdDtoBuilder();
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
