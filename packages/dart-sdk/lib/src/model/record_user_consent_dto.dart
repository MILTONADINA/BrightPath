//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_user_consent_dto.g.dart';

/// RecordUserConsentDto
///
/// Properties:
/// * [purpose]
/// * [version]
/// * [accepted] - True accepts; false appends a withdrawal.
@BuiltValue()
abstract class RecordUserConsentDto
    implements Built<RecordUserConsentDto, RecordUserConsentDtoBuilder> {
  @BuiltValueField(wireName: r'purpose')
  RecordUserConsentDtoPurposeEnum get purpose;
  // enum purposeEnum {  privacy_policy,  terms_of_service,  };

  @BuiltValueField(wireName: r'version')
  String get version;

  /// True accepts; false appends a withdrawal.
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  RecordUserConsentDto._();

  factory RecordUserConsentDto([void updates(RecordUserConsentDtoBuilder b)]) =
      _$RecordUserConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordUserConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordUserConsentDto> get serializer =>
      _$RecordUserConsentDtoSerializer();
}

class _$RecordUserConsentDtoSerializer
    implements PrimitiveSerializer<RecordUserConsentDto> {
  @override
  final Iterable<Type> types = const [
    RecordUserConsentDto,
    _$RecordUserConsentDto,
  ];

  @override
  final String wireName = r'RecordUserConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordUserConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(RecordUserConsentDtoPurposeEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordUserConsentDto object, {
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
    required RecordUserConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordUserConsentDtoPurposeEnum,
                    ),
                  )
                  as RecordUserConsentDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accepted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordUserConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordUserConsentDtoBuilder();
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

class RecordUserConsentDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'privacy_policy')
  static const RecordUserConsentDtoPurposeEnum privacyPolicy =
      _$recordUserConsentDtoPurposeEnum_privacyPolicy;
  @BuiltValueEnumConst(wireName: r'terms_of_service')
  static const RecordUserConsentDtoPurposeEnum termsOfService =
      _$recordUserConsentDtoPurposeEnum_termsOfService;

  static Serializer<RecordUserConsentDtoPurposeEnum> get serializer =>
      _$recordUserConsentDtoPurposeEnumSerializer;

  const RecordUserConsentDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<RecordUserConsentDtoPurposeEnum> get values =>
      _$recordUserConsentDtoPurposeEnumValues;
  static RecordUserConsentDtoPurposeEnum valueOf(String name) =>
      _$recordUserConsentDtoPurposeEnumValueOf(name);
}
