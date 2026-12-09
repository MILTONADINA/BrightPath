//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_partner_dto.g.dart';

/// UpdatePartnerDto
///
/// Properties:
/// * [companyName]
/// * [industrySector]
/// * [contactPerson]
/// * [contactEmail]
/// * [contactPhone]
/// * [city]
/// * [maxAttachmentSlots]
/// * [isActive]
@BuiltValue()
abstract class UpdatePartnerDto
    implements Built<UpdatePartnerDto, UpdatePartnerDtoBuilder> {
  @BuiltValueField(wireName: r'company_name')
  String? get companyName;

  @BuiltValueField(wireName: r'industry_sector')
  String? get industrySector;

  @BuiltValueField(wireName: r'contact_person')
  String? get contactPerson;

  @BuiltValueField(wireName: r'contact_email')
  String? get contactEmail;

  @BuiltValueField(wireName: r'contact_phone')
  String? get contactPhone;

  @BuiltValueField(wireName: r'city')
  String? get city;

  @BuiltValueField(wireName: r'max_attachment_slots')
  num? get maxAttachmentSlots;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdatePartnerDto._();

  factory UpdatePartnerDto([void updates(UpdatePartnerDtoBuilder b)]) =
      _$UpdatePartnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdatePartnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdatePartnerDto> get serializer =>
      _$UpdatePartnerDtoSerializer();
}

class _$UpdatePartnerDtoSerializer
    implements PrimitiveSerializer<UpdatePartnerDto> {
  @override
  final Iterable<Type> types = const [UpdatePartnerDto, _$UpdatePartnerDto];

  @override
  final String wireName = r'UpdatePartnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdatePartnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.companyName != null) {
      yield r'company_name';
      yield serializers.serialize(
        object.companyName,
        specifiedType: const FullType(String),
      );
    }
    if (object.industrySector != null) {
      yield r'industry_sector';
      yield serializers.serialize(
        object.industrySector,
        specifiedType: const FullType(String),
      );
    }
    if (object.contactPerson != null) {
      yield r'contact_person';
      yield serializers.serialize(
        object.contactPerson,
        specifiedType: const FullType(String),
      );
    }
    if (object.contactEmail != null) {
      yield r'contact_email';
      yield serializers.serialize(
        object.contactEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.contactPhone != null) {
      yield r'contact_phone';
      yield serializers.serialize(
        object.contactPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxAttachmentSlots != null) {
      yield r'max_attachment_slots';
      yield serializers.serialize(
        object.maxAttachmentSlots,
        specifiedType: const FullType(num),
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
    UpdatePartnerDto object, {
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
    required UpdatePartnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'company_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.companyName = valueDes;
          break;
        case r'industry_sector':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.industrySector = valueDes;
          break;
        case r'contact_person':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactPerson = valueDes;
          break;
        case r'contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactEmail = valueDes;
          break;
        case r'contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactPhone = valueDes;
          break;
        case r'city':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.city = valueDes;
          break;
        case r'max_attachment_slots':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxAttachmentSlots = valueDes;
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
  UpdatePartnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdatePartnerDtoBuilder();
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
