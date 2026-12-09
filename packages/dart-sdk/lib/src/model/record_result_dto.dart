//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_result_dto.g.dart';

/// RecordResultDto
///
/// Properties:
/// * [participationId]
/// * [value]
/// * [sourceRef]
/// * [intentId]
@BuiltValue()
abstract class RecordResultDto
    implements Built<RecordResultDto, RecordResultDtoBuilder> {
  @BuiltValueField(wireName: r'participation_id')
  String get participationId;

  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordResultDto._();

  factory RecordResultDto([void updates(RecordResultDtoBuilder b)]) =
      _$RecordResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordResultDto> get serializer =>
      _$RecordResultDtoSerializer();
}

class _$RecordResultDtoSerializer
    implements PrimitiveSerializer<RecordResultDto> {
  @override
  final Iterable<Type> types = const [RecordResultDto, _$RecordResultDto];

  @override
  final String wireName = r'RecordResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'participation_id';
    yield serializers.serialize(
      object.participationId,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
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
    RecordResultDto object, {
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
    required RecordResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'participation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participationId = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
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
  RecordResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordResultDtoBuilder();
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
