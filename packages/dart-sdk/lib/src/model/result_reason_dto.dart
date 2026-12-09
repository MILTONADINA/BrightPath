//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'result_reason_dto.g.dart';

/// ResultReasonDto
///
/// Properties:
/// * [text] - Reason stated by the board
/// * [sourceRef] - Source the reason cites (document, minute or rule reference)
@BuiltValue()
abstract class ResultReasonDto
    implements Built<ResultReasonDto, ResultReasonDtoBuilder> {
  /// Reason stated by the board
  @BuiltValueField(wireName: r'text')
  String get text;

  /// Source the reason cites (document, minute or rule reference)
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  ResultReasonDto._();

  factory ResultReasonDto([void updates(ResultReasonDtoBuilder b)]) =
      _$ResultReasonDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResultReasonDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResultReasonDto> get serializer =>
      _$ResultReasonDtoSerializer();
}

class _$ResultReasonDtoSerializer
    implements PrimitiveSerializer<ResultReasonDto> {
  @override
  final Iterable<Type> types = const [ResultReasonDto, _$ResultReasonDto];

  @override
  final String wireName = r'ResultReasonDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResultReasonDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResultReasonDto object, {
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
    required ResultReasonDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResultReasonDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResultReasonDtoBuilder();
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
