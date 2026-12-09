//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_report_card_dto.g.dart';

/// GenerateReportCardDto
///
/// Properties:
/// * [studentId] - Student to generate for
/// * [termId] - Term the report card covers
@BuiltValue()
abstract class GenerateReportCardDto
    implements Built<GenerateReportCardDto, GenerateReportCardDtoBuilder> {
  /// Student to generate for
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Term the report card covers
  @BuiltValueField(wireName: r'termId')
  String get termId;

  GenerateReportCardDto._();

  factory GenerateReportCardDto([
    void updates(GenerateReportCardDtoBuilder b),
  ]) = _$GenerateReportCardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateReportCardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateReportCardDto> get serializer =>
      _$GenerateReportCardDtoSerializer();
}

class _$GenerateReportCardDtoSerializer
    implements PrimitiveSerializer<GenerateReportCardDto> {
  @override
  final Iterable<Type> types = const [
    GenerateReportCardDto,
    _$GenerateReportCardDto,
  ];

  @override
  final String wireName = r'GenerateReportCardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateReportCardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'termId';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateReportCardDto object, {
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
    required GenerateReportCardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GenerateReportCardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateReportCardDtoBuilder();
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
