//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_reinstate_grant_dto.g.dart';

/// PrincipalCapabilitiesReinstateGrantDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion] - Version the caller last read (compare-and-set)
/// * [reason]
/// * [effectiveTo]
/// * [grantorAuthorityStamp] - authority_stamp from the delegable read
@BuiltValue()
abstract class PrincipalCapabilitiesReinstateGrantDto
    implements
        Built<
          PrincipalCapabilitiesReinstateGrantDto,
          PrincipalCapabilitiesReinstateGrantDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// authority_stamp from the delegable read
  @BuiltValueField(wireName: r'grantor_authority_stamp')
  String get grantorAuthorityStamp;

  PrincipalCapabilitiesReinstateGrantDto._();

  factory PrincipalCapabilitiesReinstateGrantDto([
    void updates(PrincipalCapabilitiesReinstateGrantDtoBuilder b),
  ]) = _$PrincipalCapabilitiesReinstateGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesReinstateGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesReinstateGrantDto> get serializer =>
      _$PrincipalCapabilitiesReinstateGrantDtoSerializer();
}

class _$PrincipalCapabilitiesReinstateGrantDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesReinstateGrantDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesReinstateGrantDto,
    _$PrincipalCapabilitiesReinstateGrantDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesReinstateGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesReinstateGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'grantor_authority_stamp';
    yield serializers.serialize(
      object.grantorAuthorityStamp,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesReinstateGrantDto object, {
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
    required PrincipalCapabilitiesReinstateGrantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'grantor_authority_stamp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantorAuthorityStamp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesReinstateGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesReinstateGrantDtoBuilder();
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
