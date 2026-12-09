//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_packet_dto.g.dart';

/// LearnerMembershipTransferPacketDto
///
/// Properties:
/// * [fullName] - Full name in any script, single field
/// * [dateOfBirth]
/// * [externalLearnerRef] - The source institution reference for this learner
@BuiltValue()
abstract class LearnerMembershipTransferPacketDto
    implements
        Built<
          LearnerMembershipTransferPacketDto,
          LearnerMembershipTransferPacketDtoBuilder
        > {
  /// Full name in any script, single field
  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  @BuiltValueField(wireName: r'date_of_birth')
  String get dateOfBirth;

  /// The source institution reference for this learner
  @BuiltValueField(wireName: r'external_learner_ref')
  String get externalLearnerRef;

  LearnerMembershipTransferPacketDto._();

  factory LearnerMembershipTransferPacketDto([
    void updates(LearnerMembershipTransferPacketDtoBuilder b),
  ]) = _$LearnerMembershipTransferPacketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferPacketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferPacketDto> get serializer =>
      _$LearnerMembershipTransferPacketDtoSerializer();
}

class _$LearnerMembershipTransferPacketDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferPacketDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferPacketDto,
    _$LearnerMembershipTransferPacketDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferPacketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferPacketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    yield r'date_of_birth';
    yield serializers.serialize(
      object.dateOfBirth,
      specifiedType: const FullType(String),
    );
    yield r'external_learner_ref';
    yield serializers.serialize(
      object.externalLearnerRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferPacketDto object, {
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
    required LearnerMembershipTransferPacketDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dateOfBirth = valueDes;
          break;
        case r'external_learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalLearnerRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferPacketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferPacketDtoBuilder();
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
