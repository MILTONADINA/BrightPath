//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_boundaries_journey_dto.g.dart';

/// OfflineBoundariesJourneyDto
///
/// Properties:
/// * [journeyId]
/// * [catalogueOperationId]
/// * [custodyClass]
/// * [retentionRule]
/// * [purgeRule]
@BuiltValue()
abstract class OfflineBoundariesJourneyDto
    implements
        Built<OfflineBoundariesJourneyDto, OfflineBoundariesJourneyDtoBuilder> {
  @BuiltValueField(wireName: r'journey_id')
  String get journeyId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'custody_class')
  String get custodyClass;

  @BuiltValueField(wireName: r'retention_rule')
  String get retentionRule;

  @BuiltValueField(wireName: r'purge_rule')
  String get purgeRule;

  OfflineBoundariesJourneyDto._();

  factory OfflineBoundariesJourneyDto([
    void updates(OfflineBoundariesJourneyDtoBuilder b),
  ]) = _$OfflineBoundariesJourneyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineBoundariesJourneyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineBoundariesJourneyDto> get serializer =>
      _$OfflineBoundariesJourneyDtoSerializer();
}

class _$OfflineBoundariesJourneyDtoSerializer
    implements PrimitiveSerializer<OfflineBoundariesJourneyDto> {
  @override
  final Iterable<Type> types = const [
    OfflineBoundariesJourneyDto,
    _$OfflineBoundariesJourneyDto,
  ];

  @override
  final String wireName = r'OfflineBoundariesJourneyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineBoundariesJourneyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'journey_id';
    yield serializers.serialize(
      object.journeyId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'custody_class';
    yield serializers.serialize(
      object.custodyClass,
      specifiedType: const FullType(String),
    );
    yield r'retention_rule';
    yield serializers.serialize(
      object.retentionRule,
      specifiedType: const FullType(String),
    );
    yield r'purge_rule';
    yield serializers.serialize(
      object.purgeRule,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineBoundariesJourneyDto object, {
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
    required OfflineBoundariesJourneyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'journey_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journeyId = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'custody_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyClass = valueDes;
          break;
        case r'retention_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionRule = valueDes;
          break;
        case r'purge_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purgeRule = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineBoundariesJourneyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineBoundariesJourneyDtoBuilder();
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
