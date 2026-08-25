//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/school_preferences_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_org_school_dto.g.dart';

/// UpdateOrgSchoolDto
///
/// Properties:
/// * [name]
/// * [type]
/// * [code]
/// * [address]
/// * [city]
/// * [postalCode]
/// * [phone]
/// * [email]
/// * [website]
/// * [principalName]
/// * [establishedYear]
/// * [isActive]
/// * [logoUrl] - Branding logo URL (stored in settings)
/// * [motto] - School motto (stored in settings)
/// * [preferences] - Academic/System/Communication preferences (stored in settings JSON)
@BuiltValue()
abstract class UpdateOrgSchoolDto
    implements Built<UpdateOrgSchoolDto, UpdateOrgSchoolDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'type')
  String? get type;

  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'address')
  String? get address;

  @BuiltValueField(wireName: r'city')
  String? get city;

  @BuiltValueField(wireName: r'postal_code')
  String? get postalCode;

  @BuiltValueField(wireName: r'phone')
  String? get phone;

  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'website')
  String? get website;

  @BuiltValueField(wireName: r'principal_name')
  String? get principalName;

  @BuiltValueField(wireName: r'established_year')
  num? get establishedYear;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Branding logo URL (stored in settings)
  @BuiltValueField(wireName: r'logo_url')
  String? get logoUrl;

  /// School motto (stored in settings)
  @BuiltValueField(wireName: r'motto')
  String? get motto;

  /// Academic/System/Communication preferences (stored in settings JSON)
  @BuiltValueField(wireName: r'preferences')
  SchoolPreferencesDto? get preferences;

  UpdateOrgSchoolDto._();

  factory UpdateOrgSchoolDto([void updates(UpdateOrgSchoolDtoBuilder b)]) =
      _$UpdateOrgSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateOrgSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateOrgSchoolDto> get serializer =>
      _$UpdateOrgSchoolDtoSerializer();
}

class _$UpdateOrgSchoolDtoSerializer
    implements PrimitiveSerializer<UpdateOrgSchoolDto> {
  @override
  final Iterable<Type> types = const [UpdateOrgSchoolDto, _$UpdateOrgSchoolDto];

  @override
  final String wireName = r'UpdateOrgSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateOrgSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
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
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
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
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.postalCode != null) {
      yield r'postal_code';
      yield serializers.serialize(
        object.postalCode,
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
    if (object.website != null) {
      yield r'website';
      yield serializers.serialize(
        object.website,
        specifiedType: const FullType(String),
      );
    }
    if (object.principalName != null) {
      yield r'principal_name';
      yield serializers.serialize(
        object.principalName,
        specifiedType: const FullType(String),
      );
    }
    if (object.establishedYear != null) {
      yield r'established_year';
      yield serializers.serialize(
        object.establishedYear,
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
    if (object.logoUrl != null) {
      yield r'logo_url';
      yield serializers.serialize(
        object.logoUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.motto != null) {
      yield r'motto';
      yield serializers.serialize(
        object.motto,
        specifiedType: const FullType(String),
      );
    }
    if (object.preferences != null) {
      yield r'preferences';
      yield serializers.serialize(
        object.preferences,
        specifiedType: const FullType(SchoolPreferencesDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateOrgSchoolDto object, {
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
    required UpdateOrgSchoolDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'city':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.city = valueDes;
          break;
        case r'postal_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postalCode = valueDes;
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
        case r'website':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.website = valueDes;
          break;
        case r'principal_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalName = valueDes;
          break;
        case r'established_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.establishedYear = valueDes;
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
        case r'logo_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logoUrl = valueDes;
          break;
        case r'motto':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.motto = valueDes;
          break;
        case r'preferences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SchoolPreferencesDto),
                  )
                  as SchoolPreferencesDto;
          result.preferences.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateOrgSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateOrgSchoolDtoBuilder();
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
