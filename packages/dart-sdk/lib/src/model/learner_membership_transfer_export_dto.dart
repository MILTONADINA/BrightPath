//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_export_dto.g.dart';

/// LearnerMembershipTransferExportDto
///
/// Properties:
/// * [fields] - Packet field keys; each must be in the approved minimum packet
/// * [recipientConfirmationRef] - Reference to the recipient/destination confirmation
/// * [basisRef] - Reference to the recorded consent or lawful basis
/// * [expiresAt] - Expiry of the packet (ISO 8601 date-time, in the future)
/// * [irreversibleDownloadAcknowledged] - The issuer confirmed the irreversible-download warning
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferExportDto
    implements
        Built<
          LearnerMembershipTransferExportDto,
          LearnerMembershipTransferExportDtoBuilder
        > {
  /// Packet field keys; each must be in the approved minimum packet
  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  /// Reference to the recipient/destination confirmation
  @BuiltValueField(wireName: r'recipient_confirmation_ref')
  String get recipientConfirmationRef;

  /// Reference to the recorded consent or lawful basis
  @BuiltValueField(wireName: r'basis_ref')
  String get basisRef;

  /// Expiry of the packet (ISO 8601 date-time, in the future)
  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  /// The issuer confirmed the irreversible-download warning
  @BuiltValueField(wireName: r'irreversible_download_acknowledged')
  bool get irreversibleDownloadAcknowledged;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferExportDto._();

  factory LearnerMembershipTransferExportDto([
    void updates(LearnerMembershipTransferExportDtoBuilder b),
  ]) = _$LearnerMembershipTransferExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferExportDto> get serializer =>
      _$LearnerMembershipTransferExportDtoSerializer();
}

class _$LearnerMembershipTransferExportDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferExportDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferExportDto,
    _$LearnerMembershipTransferExportDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recipient_confirmation_ref';
    yield serializers.serialize(
      object.recipientConfirmationRef,
      specifiedType: const FullType(String),
    );
    yield r'basis_ref';
    yield serializers.serialize(
      object.basisRef,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
    yield r'irreversible_download_acknowledged';
    yield serializers.serialize(
      object.irreversibleDownloadAcknowledged,
      specifiedType: const FullType(bool),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferExportDto object, {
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
    required LearnerMembershipTransferExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'recipient_confirmation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientConfirmationRef = valueDes;
          break;
        case r'basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisRef = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        case r'irreversible_download_acknowledged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.irreversibleDownloadAcknowledged = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferExportDtoBuilder();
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
