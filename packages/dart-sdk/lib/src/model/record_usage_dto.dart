//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_usage_dto.g.dart';

/// RecordUsageDto
///
/// Properties:
/// * [operation] - Operation to record
/// * [count] - Number of operations to record
@BuiltValue()
abstract class RecordUsageDto
    implements Built<RecordUsageDto, RecordUsageDtoBuilder> {
  /// Operation to record
  @BuiltValueField(wireName: r'operation')
  String get operation;

  /// Number of operations to record
  @BuiltValueField(wireName: r'count')
  num get count;

  RecordUsageDto._();

  factory RecordUsageDto([void updates(RecordUsageDtoBuilder b)]) =
      _$RecordUsageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordUsageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordUsageDto> get serializer =>
      _$RecordUsageDtoSerializer();
}

class _$RecordUsageDtoSerializer
    implements PrimitiveSerializer<RecordUsageDto> {
  @override
  final Iterable<Type> types = const [RecordUsageDto, _$RecordUsageDto];

  @override
  final String wireName = r'RecordUsageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordUsageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordUsageDto object, {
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
    required RecordUsageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordUsageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordUsageDtoBuilder();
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
