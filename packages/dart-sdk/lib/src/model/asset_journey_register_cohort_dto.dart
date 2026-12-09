//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_register_cohort_dto.g.dart';

/// AssetJourneyRegisterCohortDto
///
/// Properties:
/// * [organizationId]
/// * [asOf]
/// * [total]
@BuiltValue()
abstract class AssetJourneyRegisterCohortDto
    implements
        Built<
          AssetJourneyRegisterCohortDto,
          AssetJourneyRegisterCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'asOf')
  DateTime get asOf;

  @BuiltValueField(wireName: r'total')
  int get total;

  AssetJourneyRegisterCohortDto._();

  factory AssetJourneyRegisterCohortDto([
    void updates(AssetJourneyRegisterCohortDtoBuilder b),
  ]) = _$AssetJourneyRegisterCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyRegisterCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyRegisterCohortDto> get serializer =>
      _$AssetJourneyRegisterCohortDtoSerializer();
}

class _$AssetJourneyRegisterCohortDtoSerializer
    implements PrimitiveSerializer<AssetJourneyRegisterCohortDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyRegisterCohortDto,
    _$AssetJourneyRegisterCohortDto,
  ];

  @override
  final String wireName = r'AssetJourneyRegisterCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyRegisterCohortDto object, {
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
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyRegisterCohortDto object, {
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
    required AssetJourneyRegisterCohortDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  AssetJourneyRegisterCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyRegisterCohortDtoBuilder();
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
