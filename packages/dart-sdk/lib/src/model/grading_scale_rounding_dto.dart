//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_rounding_dto.g.dart';

/// GradingScaleRoundingDto
///
/// Properties:
/// * [stage]
/// * [places]
/// * [mode]
@BuiltValue()
abstract class GradingScaleRoundingDto
    implements Built<GradingScaleRoundingDto, GradingScaleRoundingDtoBuilder> {
  @BuiltValueField(wireName: r'stage')
  GradingScaleRoundingDtoStageEnum get stage;
  // enum stageEnum {  before_banding,  };

  @BuiltValueField(wireName: r'places')
  num get places;

  @BuiltValueField(wireName: r'mode')
  GradingScaleRoundingDtoModeEnum get mode;
  // enum modeEnum {  half_up,  };

  GradingScaleRoundingDto._();

  factory GradingScaleRoundingDto([
    void updates(GradingScaleRoundingDtoBuilder b),
  ]) = _$GradingScaleRoundingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradingScaleRoundingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleRoundingDto> get serializer =>
      _$GradingScaleRoundingDtoSerializer();
}

class _$GradingScaleRoundingDtoSerializer
    implements PrimitiveSerializer<GradingScaleRoundingDto> {
  @override
  final Iterable<Type> types = const [
    GradingScaleRoundingDto,
    _$GradingScaleRoundingDto,
  ];

  @override
  final String wireName = r'GradingScaleRoundingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleRoundingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stage';
    yield serializers.serialize(
      object.stage,
      specifiedType: const FullType(GradingScaleRoundingDtoStageEnum),
    );
    yield r'places';
    yield serializers.serialize(
      object.places,
      specifiedType: const FullType(num),
    );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(GradingScaleRoundingDtoModeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradingScaleRoundingDto object, {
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
    required GradingScaleRoundingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradingScaleRoundingDtoStageEnum,
                    ),
                  )
                  as GradingScaleRoundingDtoStageEnum;
          result.stage = valueDes;
          break;
        case r'places':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.places = valueDes;
          break;
        case r'mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradingScaleRoundingDtoModeEnum,
                    ),
                  )
                  as GradingScaleRoundingDtoModeEnum;
          result.mode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradingScaleRoundingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingScaleRoundingDtoBuilder();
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

class GradingScaleRoundingDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_banding')
  static const GradingScaleRoundingDtoStageEnum beforeBanding =
      _$gradingScaleRoundingDtoStageEnum_beforeBanding;

  static Serializer<GradingScaleRoundingDtoStageEnum> get serializer =>
      _$gradingScaleRoundingDtoStageEnumSerializer;

  const GradingScaleRoundingDtoStageEnum._(String name) : super(name);

  static BuiltSet<GradingScaleRoundingDtoStageEnum> get values =>
      _$gradingScaleRoundingDtoStageEnumValues;
  static GradingScaleRoundingDtoStageEnum valueOf(String name) =>
      _$gradingScaleRoundingDtoStageEnumValueOf(name);
}

class GradingScaleRoundingDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'half_up')
  static const GradingScaleRoundingDtoModeEnum halfUp =
      _$gradingScaleRoundingDtoModeEnum_halfUp;

  static Serializer<GradingScaleRoundingDtoModeEnum> get serializer =>
      _$gradingScaleRoundingDtoModeEnumSerializer;

  const GradingScaleRoundingDtoModeEnum._(String name) : super(name);

  static BuiltSet<GradingScaleRoundingDtoModeEnum> get values =>
      _$gradingScaleRoundingDtoModeEnumValues;
  static GradingScaleRoundingDtoModeEnum valueOf(String name) =>
      _$gradingScaleRoundingDtoModeEnumValueOf(name);
}
