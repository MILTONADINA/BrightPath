//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_exam_arrangement_dto.g.dart';

/// RequestExamArrangementDto
///
/// Properties:
/// * [reason] - Special arrangement requested; recording a request does not approve it
/// * [intentId] - Client idempotency key; a replay returns the original request
@BuiltValue()
abstract class RequestExamArrangementDto
    implements
        Built<RequestExamArrangementDto, RequestExamArrangementDtoBuilder> {
  /// Special arrangement requested; recording a request does not approve it
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key; a replay returns the original request
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RequestExamArrangementDto._();

  factory RequestExamArrangementDto([
    void updates(RequestExamArrangementDtoBuilder b),
  ]) = _$RequestExamArrangementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestExamArrangementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestExamArrangementDto> get serializer =>
      _$RequestExamArrangementDtoSerializer();
}

class _$RequestExamArrangementDtoSerializer
    implements PrimitiveSerializer<RequestExamArrangementDto> {
  @override
  final Iterable<Type> types = const [
    RequestExamArrangementDto,
    _$RequestExamArrangementDto,
  ];

  @override
  final String wireName = r'RequestExamArrangementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestExamArrangementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestExamArrangementDto object, {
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
    required RequestExamArrangementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestExamArrangementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestExamArrangementDtoBuilder();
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
