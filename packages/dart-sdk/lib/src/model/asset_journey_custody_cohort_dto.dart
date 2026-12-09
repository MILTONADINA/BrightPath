//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_cohort_dto.g.dart';

/// AssetJourneyCustodyCohortDto
///
/// Properties:
/// * [organizationId]
/// * [asOf]
/// * [total]
@BuiltValue()
abstract class AssetJourneyCustodyCohortDto
    implements
        Built<
          AssetJourneyCustodyCohortDto,
          AssetJourneyCustodyCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'asOf')
  DateTime get asOf;

  @BuiltValueField(wireName: r'total')
  num get total;

  AssetJourneyCustodyCohortDto._();

  factory AssetJourneyCustodyCohortDto([
    void updates(AssetJourneyCustodyCohortDtoBuilder b),
  ]) = _$AssetJourneyCustodyCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCustodyCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyCohortDto> get serializer =>
      _$AssetJourneyCustodyCohortDtoSerializer();
}

class _$AssetJourneyCustodyCohortDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCustodyCohortDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyCohortDto,
    _$AssetJourneyCustodyCohortDto,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'asOf';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCustodyCohortDto object, {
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
    required AssetJourneyCustodyCohortDtoBuilder result,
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
        case r'asOf':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCustodyCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyCohortDtoBuilder();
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
