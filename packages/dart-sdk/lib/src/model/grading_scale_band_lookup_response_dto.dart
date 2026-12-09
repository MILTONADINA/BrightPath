//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grading_scale_band_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_band_lookup_response_dto.g.dart';

/// GradingScaleBandLookupResponseDto
///
/// Properties:
/// * [versionNo]
/// * [roundedValue] - Input after the declared rounding stage (exact decimal)
/// * [band]
@BuiltValue()
abstract class GradingScaleBandLookupResponseDto
    implements
        Built<
          GradingScaleBandLookupResponseDto,
          GradingScaleBandLookupResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// Input after the declared rounding stage (exact decimal)
  @BuiltValueField(wireName: r'rounded_value')
  String get roundedValue;

  @BuiltValueField(wireName: r'band')
  GradingScaleBandDto get band;

  GradingScaleBandLookupResponseDto._();

  factory GradingScaleBandLookupResponseDto([
    void updates(GradingScaleBandLookupResponseDtoBuilder b),
  ]) = _$GradingScaleBandLookupResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradingScaleBandLookupResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleBandLookupResponseDto> get serializer =>
      _$GradingScaleBandLookupResponseDtoSerializer();
}

class _$GradingScaleBandLookupResponseDtoSerializer
    implements PrimitiveSerializer<GradingScaleBandLookupResponseDto> {
  @override
  final Iterable<Type> types = const [
    GradingScaleBandLookupResponseDto,
    _$GradingScaleBandLookupResponseDto,
  ];

  @override
  final String wireName = r'GradingScaleBandLookupResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleBandLookupResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'rounded_value';
    yield serializers.serialize(
      object.roundedValue,
      specifiedType: const FullType(String),
    );
    yield r'band';
    yield serializers.serialize(
      object.band,
      specifiedType: const FullType(GradingScaleBandDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradingScaleBandLookupResponseDto object, {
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
    required GradingScaleBandLookupResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'rounded_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundedValue = valueDes;
          break;
        case r'band':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(GradingScaleBandDto),
                  )
                  as GradingScaleBandDto;
          result.band.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradingScaleBandLookupResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingScaleBandLookupResponseDtoBuilder();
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
