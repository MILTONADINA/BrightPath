//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_handover_packet_dto.g.dart';

/// LearnerMembershipHandoverPacketDto
///
/// Properties:
/// * [fields]
/// * [values] - Packet values, returned once on first issue; null on a replay
/// * [expiresAt]
@BuiltValue()
abstract class LearnerMembershipHandoverPacketDto
    implements
        Built<
          LearnerMembershipHandoverPacketDto,
          LearnerMembershipHandoverPacketDtoBuilder
        > {
  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  /// Packet values, returned once on first issue; null on a replay
  @BuiltValueField(wireName: r'values')
  BuiltMap<String, String?>? get values;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  LearnerMembershipHandoverPacketDto._();

  factory LearnerMembershipHandoverPacketDto([
    void updates(LearnerMembershipHandoverPacketDtoBuilder b),
  ]) = _$LearnerMembershipHandoverPacketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipHandoverPacketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipHandoverPacketDto> get serializer =>
      _$LearnerMembershipHandoverPacketDtoSerializer();
}

class _$LearnerMembershipHandoverPacketDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipHandoverPacketDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipHandoverPacketDto,
    _$LearnerMembershipHandoverPacketDto,
  ];

  @override
  final String wireName = r'LearnerMembershipHandoverPacketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipHandoverPacketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'values';
    yield object.values == null
        ? null
        : serializers.serialize(
            object.values,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(String),
            ]),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipHandoverPacketDto object, {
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
    required LearnerMembershipHandoverPacketDtoBuilder result,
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
        case r'values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(String),
                    ]),
                  )
                  as BuiltMap<String, String?>?;
          if (valueDes == null) continue;
          result.values.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipHandoverPacketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipHandoverPacketDtoBuilder();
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
