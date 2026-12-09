//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_acknowledgement_dto.g.dart';

/// AssetJourneyAcknowledgementDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
@BuiltValue()
abstract class AssetJourneyAcknowledgementDto
    implements
        Built<
          AssetJourneyAcknowledgementDto,
          AssetJourneyAcknowledgementDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AssetJourneyAcknowledgementDto._();

  factory AssetJourneyAcknowledgementDto([
    void updates(AssetJourneyAcknowledgementDtoBuilder b),
  ]) = _$AssetJourneyAcknowledgementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAcknowledgementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAcknowledgementDto> get serializer =>
      _$AssetJourneyAcknowledgementDtoSerializer();
}

class _$AssetJourneyAcknowledgementDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAcknowledgementDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAcknowledgementDto,
    _$AssetJourneyAcknowledgementDto,
  ];

  @override
  final String wireName = r'AssetJourneyAcknowledgementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAcknowledgementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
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
    AssetJourneyAcknowledgementDto object, {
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
    required AssetJourneyAcknowledgementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
  AssetJourneyAcknowledgementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAcknowledgementDtoBuilder();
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
