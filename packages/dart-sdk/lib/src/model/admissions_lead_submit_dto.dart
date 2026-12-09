//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_submit_dto.g.dart';

/// AdmissionsLeadSubmitDto
///
/// Properties:
/// * [purpose] - Approved contact purpose published in the lead policy
/// * [channel]
/// * [contactName] - Name to address the reply to
/// * [contactValue] - Address or number for the chosen channel
/// * [noticeVersion] - Version of the notice the visitor was shown
/// * [declaresAdultSubmitter] - The visitor declares they are an adult, or a parent or guardian, submitting for themselves or their own child; false is refused
@BuiltValue()
abstract class AdmissionsLeadSubmitDto
    implements Built<AdmissionsLeadSubmitDto, AdmissionsLeadSubmitDtoBuilder> {
  /// Approved contact purpose published in the lead policy
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'channel')
  AdmissionsLeadSubmitDtoChannelEnum get channel;
  // enum channelEnum {  EMAIL,  PHONE,  SMS,  WHATSAPP,  };

  /// Name to address the reply to
  @BuiltValueField(wireName: r'contact_name')
  String get contactName;

  /// Address or number for the chosen channel
  @BuiltValueField(wireName: r'contact_value')
  String get contactValue;

  /// Version of the notice the visitor was shown
  @BuiltValueField(wireName: r'notice_version')
  String get noticeVersion;

  /// The visitor declares they are an adult, or a parent or guardian, submitting for themselves or their own child; false is refused
  @BuiltValueField(wireName: r'declares_adult_submitter')
  bool get declaresAdultSubmitter;

  AdmissionsLeadSubmitDto._();

  factory AdmissionsLeadSubmitDto([
    void updates(AdmissionsLeadSubmitDtoBuilder b),
  ]) = _$AdmissionsLeadSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadSubmitDto> get serializer =>
      _$AdmissionsLeadSubmitDtoSerializer();
}

class _$AdmissionsLeadSubmitDtoSerializer
    implements PrimitiveSerializer<AdmissionsLeadSubmitDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadSubmitDto,
    _$AdmissionsLeadSubmitDto,
  ];

  @override
  final String wireName = r'AdmissionsLeadSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(AdmissionsLeadSubmitDtoChannelEnum),
    );
    yield r'contact_name';
    yield serializers.serialize(
      object.contactName,
      specifiedType: const FullType(String),
    );
    yield r'contact_value';
    yield serializers.serialize(
      object.contactValue,
      specifiedType: const FullType(String),
    );
    yield r'notice_version';
    yield serializers.serialize(
      object.noticeVersion,
      specifiedType: const FullType(String),
    );
    yield r'declares_adult_submitter';
    yield serializers.serialize(
      object.declaresAdultSubmitter,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadSubmitDto object, {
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
    required AdmissionsLeadSubmitDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadSubmitDtoChannelEnum,
                    ),
                  )
                  as AdmissionsLeadSubmitDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactName = valueDes;
          break;
        case r'contact_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactValue = valueDes;
          break;
        case r'notice_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeVersion = valueDes;
          break;
        case r'declares_adult_submitter':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.declaresAdultSubmitter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadSubmitDtoBuilder();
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

class AdmissionsLeadSubmitDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const AdmissionsLeadSubmitDtoChannelEnum EMAIL =
      _$admissionsLeadSubmitDtoChannelEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const AdmissionsLeadSubmitDtoChannelEnum PHONE =
      _$admissionsLeadSubmitDtoChannelEnum_PHONE;
  @BuiltValueEnumConst(wireName: r'SMS')
  static const AdmissionsLeadSubmitDtoChannelEnum SMS =
      _$admissionsLeadSubmitDtoChannelEnum_SMS;
  @BuiltValueEnumConst(wireName: r'WHATSAPP')
  static const AdmissionsLeadSubmitDtoChannelEnum WHATSAPP =
      _$admissionsLeadSubmitDtoChannelEnum_WHATSAPP;

  static Serializer<AdmissionsLeadSubmitDtoChannelEnum> get serializer =>
      _$admissionsLeadSubmitDtoChannelEnumSerializer;

  const AdmissionsLeadSubmitDtoChannelEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadSubmitDtoChannelEnum> get values =>
      _$admissionsLeadSubmitDtoChannelEnumValues;
  static AdmissionsLeadSubmitDtoChannelEnum valueOf(String name) =>
      _$admissionsLeadSubmitDtoChannelEnumValueOf(name);
}
