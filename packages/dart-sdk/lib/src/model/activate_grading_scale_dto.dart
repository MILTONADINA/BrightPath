//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grading_scale_band_dto.dart';
import 'package:brightpath_api/src/model/grading_scale_rounding_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activate_grading_scale_dto.g.dart';

/// ActivateGradingScaleDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry returns the same version.
/// * [inputUnit] - Declared input unit
/// * [resolutionPlaces] - Input grid decimal places
/// * [domainMin]
/// * [domainMax]
/// * [rounding]
/// * [bands]
@BuiltValue()
abstract class ActivateGradingScaleDto
    implements Built<ActivateGradingScaleDto, ActivateGradingScaleDtoBuilder> {
  /// Client idempotency key. A retry returns the same version.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Declared input unit
  @BuiltValueField(wireName: r'input_unit')
  String get inputUnit;

  /// Input grid decimal places
  @BuiltValueField(wireName: r'resolution_places')
  num get resolutionPlaces;

  @BuiltValueField(wireName: r'domain_min')
  String get domainMin;

  @BuiltValueField(wireName: r'domain_max')
  String get domainMax;

  @BuiltValueField(wireName: r'rounding')
  GradingScaleRoundingDto? get rounding;

  @BuiltValueField(wireName: r'bands')
  BuiltList<GradingScaleBandDto> get bands;

  ActivateGradingScaleDto._();

  factory ActivateGradingScaleDto([
    void updates(ActivateGradingScaleDtoBuilder b),
  ]) = _$ActivateGradingScaleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivateGradingScaleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivateGradingScaleDto> get serializer =>
      _$ActivateGradingScaleDtoSerializer();
}

class _$ActivateGradingScaleDtoSerializer
    implements PrimitiveSerializer<ActivateGradingScaleDto> {
  @override
  final Iterable<Type> types = const [
    ActivateGradingScaleDto,
    _$ActivateGradingScaleDto,
  ];

  @override
  final String wireName = r'ActivateGradingScaleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivateGradingScaleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'input_unit';
    yield serializers.serialize(
      object.inputUnit,
      specifiedType: const FullType(String),
    );
    yield r'resolution_places';
    yield serializers.serialize(
      object.resolutionPlaces,
      specifiedType: const FullType(num),
    );
    yield r'domain_min';
    yield serializers.serialize(
      object.domainMin,
      specifiedType: const FullType(String),
    );
    yield r'domain_max';
    yield serializers.serialize(
      object.domainMax,
      specifiedType: const FullType(String),
    );
    if (object.rounding != null) {
      yield r'rounding';
      yield serializers.serialize(
        object.rounding,
        specifiedType: const FullType.nullable(GradingScaleRoundingDto),
      );
    }
    yield r'bands';
    yield serializers.serialize(
      object.bands,
      specifiedType: const FullType(BuiltList, [FullType(GradingScaleBandDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivateGradingScaleDto object, {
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
    required ActivateGradingScaleDtoBuilder result,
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
        case r'input_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inputUnit = valueDes;
          break;
        case r'resolution_places':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.resolutionPlaces = valueDes;
          break;
        case r'domain_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.domainMin = valueDes;
          break;
        case r'domain_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.domainMax = valueDes;
          break;
        case r'rounding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      GradingScaleRoundingDto,
                    ),
                  )
                  as GradingScaleRoundingDto?;
          if (valueDes == null) continue;
          result.rounding.replace(valueDes);
          break;
        case r'bands':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GradingScaleBandDto),
                    ]),
                  )
                  as BuiltList<GradingScaleBandDto>;
          result.bands.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivateGradingScaleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivateGradingScaleDtoBuilder();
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
