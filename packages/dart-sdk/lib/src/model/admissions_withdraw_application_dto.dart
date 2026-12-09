//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_withdraw_application_dto.g.dart';

/// AdmissionsWithdrawApplicationDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
@BuiltValue()
abstract class AdmissionsWithdrawApplicationDto
    implements
        Built<
          AdmissionsWithdrawApplicationDto,
          AdmissionsWithdrawApplicationDtoBuilder
        > {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  AdmissionsWithdrawApplicationDto._();

  factory AdmissionsWithdrawApplicationDto([
    void updates(AdmissionsWithdrawApplicationDtoBuilder b),
  ]) = _$AdmissionsWithdrawApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsWithdrawApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsWithdrawApplicationDto> get serializer =>
      _$AdmissionsWithdrawApplicationDtoSerializer();
}

class _$AdmissionsWithdrawApplicationDtoSerializer
    implements PrimitiveSerializer<AdmissionsWithdrawApplicationDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsWithdrawApplicationDto,
    _$AdmissionsWithdrawApplicationDto,
  ];

  @override
  final String wireName = r'AdmissionsWithdrawApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsWithdrawApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsWithdrawApplicationDto object, {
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
    required AdmissionsWithdrawApplicationDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsWithdrawApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsWithdrawApplicationDtoBuilder();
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
