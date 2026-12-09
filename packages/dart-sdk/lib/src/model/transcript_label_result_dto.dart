//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_label_result_dto.g.dart';

/// TranscriptLabelResultDto
///
/// Properties:
/// * [courseCode]
/// * [state]
@BuiltValue()
abstract class TranscriptLabelResultDto
    implements
        Built<TranscriptLabelResultDto, TranscriptLabelResultDtoBuilder> {
  @BuiltValueField(wireName: r'course_code')
  String get courseCode;

  @BuiltValueField(wireName: r'state')
  TranscriptLabelResultDtoStateEnum get state;
  // enum stateEnum {  released,  pending,  appealed,  omitted,  };

  TranscriptLabelResultDto._();

  factory TranscriptLabelResultDto([
    void updates(TranscriptLabelResultDtoBuilder b),
  ]) = _$TranscriptLabelResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptLabelResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptLabelResultDto> get serializer =>
      _$TranscriptLabelResultDtoSerializer();
}

class _$TranscriptLabelResultDtoSerializer
    implements PrimitiveSerializer<TranscriptLabelResultDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptLabelResultDto,
    _$TranscriptLabelResultDto,
  ];

  @override
  final String wireName = r'TranscriptLabelResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptLabelResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_code';
    yield serializers.serialize(
      object.courseCode,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TranscriptLabelResultDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptLabelResultDto object, {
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
    required TranscriptLabelResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseCode = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptLabelResultDtoStateEnum,
                    ),
                  )
                  as TranscriptLabelResultDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptLabelResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptLabelResultDtoBuilder();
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

class TranscriptLabelResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'released')
  static const TranscriptLabelResultDtoStateEnum released =
      _$transcriptLabelResultDtoStateEnum_released;
  @BuiltValueEnumConst(wireName: r'pending')
  static const TranscriptLabelResultDtoStateEnum pending =
      _$transcriptLabelResultDtoStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'appealed')
  static const TranscriptLabelResultDtoStateEnum appealed =
      _$transcriptLabelResultDtoStateEnum_appealed;
  @BuiltValueEnumConst(wireName: r'omitted')
  static const TranscriptLabelResultDtoStateEnum omitted =
      _$transcriptLabelResultDtoStateEnum_omitted;

  static Serializer<TranscriptLabelResultDtoStateEnum> get serializer =>
      _$transcriptLabelResultDtoStateEnumSerializer;

  const TranscriptLabelResultDtoStateEnum._(String name) : super(name);

  static BuiltSet<TranscriptLabelResultDtoStateEnum> get values =>
      _$transcriptLabelResultDtoStateEnumValues;
  static TranscriptLabelResultDtoStateEnum valueOf(String name) =>
      _$transcriptLabelResultDtoStateEnumValueOf(name);
}
