//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grading_scale_band_dto.dart';
import 'package:brightpath_api/src/model/grading_scale_rounding_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_spec_response_dto.g.dart';

/// GradingScaleSpecResponseDto
///
/// Properties:
/// * [inputUnit]
/// * [resolutionPlaces]
/// * [domainMin]
/// * [domainMax]
/// * [rounding]
/// * [bands]
@BuiltValue()
abstract class GradingScaleSpecResponseDto
    implements
        Built<GradingScaleSpecResponseDto, GradingScaleSpecResponseDtoBuilder> {
  @BuiltValueField(wireName: r'input_unit')
  String get inputUnit;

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

  GradingScaleSpecResponseDto._();

  factory GradingScaleSpecResponseDto([
    void updates(GradingScaleSpecResponseDtoBuilder b),
  ]) = _$GradingScaleSpecResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradingScaleSpecResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleSpecResponseDto> get serializer =>
      _$GradingScaleSpecResponseDtoSerializer();
}

class _$GradingScaleSpecResponseDtoSerializer
    implements PrimitiveSerializer<GradingScaleSpecResponseDto> {
  @override
  final Iterable<Type> types = const [
    GradingScaleSpecResponseDto,
    _$GradingScaleSpecResponseDto,
  ];

  @override
  final String wireName = r'GradingScaleSpecResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleSpecResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'rounding';
    yield object.rounding == null
        ? null
        : serializers.serialize(
            object.rounding,
            specifiedType: const FullType.nullable(GradingScaleRoundingDto),
          );
    yield r'bands';
    yield serializers.serialize(
      object.bands,
      specifiedType: const FullType(BuiltList, [FullType(GradingScaleBandDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradingScaleSpecResponseDto object, {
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
    required GradingScaleSpecResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  GradingScaleSpecResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingScaleSpecResponseDtoBuilder();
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
