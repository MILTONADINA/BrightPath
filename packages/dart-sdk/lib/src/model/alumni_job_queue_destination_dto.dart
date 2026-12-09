//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_queue_destination_dto.g.dart';

/// AlumniJobQueueDestinationDto
///
/// Properties:
/// * [result] - Result recorded on the posting (VALID or DENIED)
/// * [host] - Validated host
/// * [scheme] - Validated scheme
/// * [reason] - Refusal reason, if any
/// * [validatedAt]
@BuiltValue()
abstract class AlumniJobQueueDestinationDto
    implements
        Built<
          AlumniJobQueueDestinationDto,
          AlumniJobQueueDestinationDtoBuilder
        > {
  /// Result recorded on the posting (VALID or DENIED)
  @BuiltValueField(wireName: r'result')
  String get result;

  /// Validated host
  @BuiltValueField(wireName: r'host')
  String? get host;

  /// Validated scheme
  @BuiltValueField(wireName: r'scheme')
  String? get scheme;

  /// Refusal reason, if any
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'validated_at')
  DateTime? get validatedAt;

  AlumniJobQueueDestinationDto._();

  factory AlumniJobQueueDestinationDto([
    void updates(AlumniJobQueueDestinationDtoBuilder b),
  ]) = _$AlumniJobQueueDestinationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobQueueDestinationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobQueueDestinationDto> get serializer =>
      _$AlumniJobQueueDestinationDtoSerializer();
}

class _$AlumniJobQueueDestinationDtoSerializer
    implements PrimitiveSerializer<AlumniJobQueueDestinationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobQueueDestinationDto,
    _$AlumniJobQueueDestinationDto,
  ];

  @override
  final String wireName = r'AlumniJobQueueDestinationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobQueueDestinationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(String),
    );
    yield r'host';
    yield object.host == null
        ? null
        : serializers.serialize(
            object.host,
            specifiedType: const FullType.nullable(String),
          );
    yield r'scheme';
    yield object.scheme == null
        ? null
        : serializers.serialize(
            object.scheme,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'validated_at';
    yield object.validatedAt == null
        ? null
        : serializers.serialize(
            object.validatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobQueueDestinationDto object, {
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
    required AlumniJobQueueDestinationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.result = valueDes;
          break;
        case r'host':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.host = valueDes;
          break;
        case r'scheme':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.scheme = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'validated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobQueueDestinationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobQueueDestinationDtoBuilder();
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
