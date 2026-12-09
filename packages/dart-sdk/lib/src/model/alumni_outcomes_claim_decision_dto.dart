//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_claim_decision_dto.g.dart';

/// AlumniOutcomesClaimDecisionDto
///
/// Properties:
/// * [claim]
/// * [supported]
/// * [reasons]
@BuiltValue()
abstract class AlumniOutcomesClaimDecisionDto
    implements
        Built<
          AlumniOutcomesClaimDecisionDto,
          AlumniOutcomesClaimDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'claim')
  AlumniOutcomesClaimDecisionDtoClaimEnum get claim;
  // enum claimEnum {  MOBILE_READY,  NATIVE,  PWA,  MPESA_DONATION,  SMS_REMINDER,  WHATSAPP_LINK,  };

  @BuiltValueField(wireName: r'supported')
  bool get supported;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  AlumniOutcomesClaimDecisionDto._();

  factory AlumniOutcomesClaimDecisionDto([
    void updates(AlumniOutcomesClaimDecisionDtoBuilder b),
  ]) = _$AlumniOutcomesClaimDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesClaimDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesClaimDecisionDto> get serializer =>
      _$AlumniOutcomesClaimDecisionDtoSerializer();
}

class _$AlumniOutcomesClaimDecisionDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesClaimDecisionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesClaimDecisionDto,
    _$AlumniOutcomesClaimDecisionDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesClaimDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesClaimDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'claim';
    yield serializers.serialize(
      object.claim,
      specifiedType: const FullType(AlumniOutcomesClaimDecisionDtoClaimEnum),
    );
    yield r'supported';
    yield serializers.serialize(
      object.supported,
      specifiedType: const FullType(bool),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesClaimDecisionDto object, {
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
    required AlumniOutcomesClaimDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'claim':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesClaimDecisionDtoClaimEnum,
                    ),
                  )
                  as AlumniOutcomesClaimDecisionDtoClaimEnum;
          result.claim = valueDes;
          break;
        case r'supported':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.supported = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesClaimDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesClaimDecisionDtoBuilder();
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

class AlumniOutcomesClaimDecisionDtoClaimEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MOBILE_READY')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum MOBILE_READY =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_MOBILE_READY;
  @BuiltValueEnumConst(wireName: r'NATIVE')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum NATIVE =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_NATIVE;
  @BuiltValueEnumConst(wireName: r'PWA')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum PWA =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_PWA;
  @BuiltValueEnumConst(wireName: r'MPESA_DONATION')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum MPESA_DONATION =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_MPESA_DONATION;
  @BuiltValueEnumConst(wireName: r'SMS_REMINDER')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum SMS_REMINDER =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_SMS_REMINDER;
  @BuiltValueEnumConst(wireName: r'WHATSAPP_LINK')
  static const AlumniOutcomesClaimDecisionDtoClaimEnum WHATSAPP_LINK =
      _$alumniOutcomesClaimDecisionDtoClaimEnum_WHATSAPP_LINK;

  static Serializer<AlumniOutcomesClaimDecisionDtoClaimEnum> get serializer =>
      _$alumniOutcomesClaimDecisionDtoClaimEnumSerializer;

  const AlumniOutcomesClaimDecisionDtoClaimEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesClaimDecisionDtoClaimEnum> get values =>
      _$alumniOutcomesClaimDecisionDtoClaimEnumValues;
  static AlumniOutcomesClaimDecisionDtoClaimEnum valueOf(String name) =>
      _$alumniOutcomesClaimDecisionDtoClaimEnumValueOf(name);
}
