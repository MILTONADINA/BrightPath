//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_acknowledgement_dto.g.dart';

/// AdmissionsLeadAcknowledgementDto
///
/// Properties:
/// * [accepted]
@BuiltValue()
abstract class AdmissionsLeadAcknowledgementDto
    implements
        Built<
          AdmissionsLeadAcknowledgementDto,
          AdmissionsLeadAcknowledgementDtoBuilder
        > {
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  AdmissionsLeadAcknowledgementDto._();

  factory AdmissionsLeadAcknowledgementDto([
    void updates(AdmissionsLeadAcknowledgementDtoBuilder b),
  ]) = _$AdmissionsLeadAcknowledgementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadAcknowledgementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadAcknowledgementDto> get serializer =>
      _$AdmissionsLeadAcknowledgementDtoSerializer();
}

class _$AdmissionsLeadAcknowledgementDtoSerializer
    implements PrimitiveSerializer<AdmissionsLeadAcknowledgementDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadAcknowledgementDto,
    _$AdmissionsLeadAcknowledgementDto,
  ];

  @override
  final String wireName = r'AdmissionsLeadAcknowledgementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadAcknowledgementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadAcknowledgementDto object, {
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
    required AdmissionsLeadAcknowledgementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  AdmissionsLeadAcknowledgementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadAcknowledgementDtoBuilder();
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
