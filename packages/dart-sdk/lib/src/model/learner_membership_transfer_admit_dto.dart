//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_transfer_packet_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_admit_dto.g.dart';

/// LearnerMembershipTransferAdmitDto
///
/// Properties:
/// * [sourceRef] - Opaque reference to the (untrusted) source of the packet
/// * [packet]
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferAdmitDto
    implements
        Built<
          LearnerMembershipTransferAdmitDto,
          LearnerMembershipTransferAdmitDtoBuilder
        > {
  /// Opaque reference to the (untrusted) source of the packet
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'packet')
  LearnerMembershipTransferPacketDto get packet;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferAdmitDto._();

  factory LearnerMembershipTransferAdmitDto([
    void updates(LearnerMembershipTransferAdmitDtoBuilder b),
  ]) = _$LearnerMembershipTransferAdmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferAdmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferAdmitDto> get serializer =>
      _$LearnerMembershipTransferAdmitDtoSerializer();
}

class _$LearnerMembershipTransferAdmitDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferAdmitDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferAdmitDto,
    _$LearnerMembershipTransferAdmitDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferAdmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferAdmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'packet';
    yield serializers.serialize(
      object.packet,
      specifiedType: const FullType(LearnerMembershipTransferPacketDto),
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
    LearnerMembershipTransferAdmitDto object, {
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
    required LearnerMembershipTransferAdmitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        case r'packet':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferPacketDto,
                    ),
                  )
                  as LearnerMembershipTransferPacketDto;
          result.packet.replace(valueDes);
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
  LearnerMembershipTransferAdmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferAdmitDtoBuilder();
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
