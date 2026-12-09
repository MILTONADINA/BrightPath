//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_communication_settings_dto.g.dart';

/// UpdateCommunicationSettingsDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant is derived from the JWT.
/// * [enableSms]
/// * [smsEnabled]
/// * [enableEmail]
/// * [emailEnabled]
/// * [enableWhatsapp]
/// * [whatsappEnabled]
/// * [pushEnabled]
/// * [requireApproval]
/// * [defaultChannel]
/// * [parentsCanMessageTeachers]
/// * [parentsCanMessagePrincipal]
/// * [teachersCanMessageParents]
/// * [requireMassMessageApproval]
/// * [allowCrossDepartment]
/// * [principalCanBroadcast]
/// * [hodCanBroadcastDepartment]
@BuiltValue()
abstract class UpdateCommunicationSettingsDto
    implements
        Built<
          UpdateCommunicationSettingsDto,
          UpdateCommunicationSettingsDtoBuilder
        > {
  /// Ignored — tenant is derived from the JWT.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'enable_sms')
  bool? get enableSms;

  @BuiltValueField(wireName: r'sms_enabled')
  bool? get smsEnabled;

  @BuiltValueField(wireName: r'enable_email')
  bool? get enableEmail;

  @BuiltValueField(wireName: r'email_enabled')
  bool? get emailEnabled;

  @BuiltValueField(wireName: r'enable_whatsapp')
  bool? get enableWhatsapp;

  @BuiltValueField(wireName: r'whatsapp_enabled')
  bool? get whatsappEnabled;

  @BuiltValueField(wireName: r'push_enabled')
  bool? get pushEnabled;

  @BuiltValueField(wireName: r'require_approval')
  bool? get requireApproval;

  @BuiltValueField(wireName: r'default_channel')
  String? get defaultChannel;

  @BuiltValueField(wireName: r'parents_can_message_teachers')
  bool? get parentsCanMessageTeachers;

  @BuiltValueField(wireName: r'parents_can_message_principal')
  bool? get parentsCanMessagePrincipal;

  @BuiltValueField(wireName: r'teachers_can_message_parents')
  bool? get teachersCanMessageParents;

  @BuiltValueField(wireName: r'require_mass_message_approval')
  bool? get requireMassMessageApproval;

  @BuiltValueField(wireName: r'allow_cross_department')
  bool? get allowCrossDepartment;

  @BuiltValueField(wireName: r'principal_can_broadcast')
  bool? get principalCanBroadcast;

  @BuiltValueField(wireName: r'hod_can_broadcast_department')
  bool? get hodCanBroadcastDepartment;

  UpdateCommunicationSettingsDto._();

  factory UpdateCommunicationSettingsDto([
    void updates(UpdateCommunicationSettingsDtoBuilder b),
  ]) = _$UpdateCommunicationSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCommunicationSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCommunicationSettingsDto> get serializer =>
      _$UpdateCommunicationSettingsDtoSerializer();
}

class _$UpdateCommunicationSettingsDtoSerializer
    implements PrimitiveSerializer<UpdateCommunicationSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCommunicationSettingsDto,
    _$UpdateCommunicationSettingsDto,
  ];

  @override
  final String wireName = r'UpdateCommunicationSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCommunicationSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.enableSms != null) {
      yield r'enable_sms';
      yield serializers.serialize(
        object.enableSms,
        specifiedType: const FullType(bool),
      );
    }
    if (object.smsEnabled != null) {
      yield r'sms_enabled';
      yield serializers.serialize(
        object.smsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enableEmail != null) {
      yield r'enable_email';
      yield serializers.serialize(
        object.enableEmail,
        specifiedType: const FullType(bool),
      );
    }
    if (object.emailEnabled != null) {
      yield r'email_enabled';
      yield serializers.serialize(
        object.emailEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enableWhatsapp != null) {
      yield r'enable_whatsapp';
      yield serializers.serialize(
        object.enableWhatsapp,
        specifiedType: const FullType(bool),
      );
    }
    if (object.whatsappEnabled != null) {
      yield r'whatsapp_enabled';
      yield serializers.serialize(
        object.whatsappEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.pushEnabled != null) {
      yield r'push_enabled';
      yield serializers.serialize(
        object.pushEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.requireApproval != null) {
      yield r'require_approval';
      yield serializers.serialize(
        object.requireApproval,
        specifiedType: const FullType(bool),
      );
    }
    if (object.defaultChannel != null) {
      yield r'default_channel';
      yield serializers.serialize(
        object.defaultChannel,
        specifiedType: const FullType(String),
      );
    }
    if (object.parentsCanMessageTeachers != null) {
      yield r'parents_can_message_teachers';
      yield serializers.serialize(
        object.parentsCanMessageTeachers,
        specifiedType: const FullType(bool),
      );
    }
    if (object.parentsCanMessagePrincipal != null) {
      yield r'parents_can_message_principal';
      yield serializers.serialize(
        object.parentsCanMessagePrincipal,
        specifiedType: const FullType(bool),
      );
    }
    if (object.teachersCanMessageParents != null) {
      yield r'teachers_can_message_parents';
      yield serializers.serialize(
        object.teachersCanMessageParents,
        specifiedType: const FullType(bool),
      );
    }
    if (object.requireMassMessageApproval != null) {
      yield r'require_mass_message_approval';
      yield serializers.serialize(
        object.requireMassMessageApproval,
        specifiedType: const FullType(bool),
      );
    }
    if (object.allowCrossDepartment != null) {
      yield r'allow_cross_department';
      yield serializers.serialize(
        object.allowCrossDepartment,
        specifiedType: const FullType(bool),
      );
    }
    if (object.principalCanBroadcast != null) {
      yield r'principal_can_broadcast';
      yield serializers.serialize(
        object.principalCanBroadcast,
        specifiedType: const FullType(bool),
      );
    }
    if (object.hodCanBroadcastDepartment != null) {
      yield r'hod_can_broadcast_department';
      yield serializers.serialize(
        object.hodCanBroadcastDepartment,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCommunicationSettingsDto object, {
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
    required UpdateCommunicationSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'enable_sms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableSms = valueDes;
          break;
        case r'sms_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.smsEnabled = valueDes;
          break;
        case r'enable_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableEmail = valueDes;
          break;
        case r'email_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.emailEnabled = valueDes;
          break;
        case r'enable_whatsapp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableWhatsapp = valueDes;
          break;
        case r'whatsapp_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.whatsappEnabled = valueDes;
          break;
        case r'push_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.pushEnabled = valueDes;
          break;
        case r'require_approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireApproval = valueDes;
          break;
        case r'default_channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defaultChannel = valueDes;
          break;
        case r'parents_can_message_teachers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.parentsCanMessageTeachers = valueDes;
          break;
        case r'parents_can_message_principal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.parentsCanMessagePrincipal = valueDes;
          break;
        case r'teachers_can_message_parents':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.teachersCanMessageParents = valueDes;
          break;
        case r'require_mass_message_approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireMassMessageApproval = valueDes;
          break;
        case r'allow_cross_department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowCrossDepartment = valueDes;
          break;
        case r'principal_can_broadcast':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.principalCanBroadcast = valueDes;
          break;
        case r'hod_can_broadcast_department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hodCanBroadcastDepartment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCommunicationSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCommunicationSettingsDtoBuilder();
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
