//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jobs_handoff_dto.g.dart';

/// AlumniJobsHandoffDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
@BuiltValue()
abstract class AlumniJobsHandoffDto
    implements Built<AlumniJobsHandoffDto, AlumniJobsHandoffDtoBuilder> {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AlumniJobsHandoffDto._();

  factory AlumniJobsHandoffDto([void updates(AlumniJobsHandoffDtoBuilder b)]) =
      _$AlumniJobsHandoffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobsHandoffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobsHandoffDto> get serializer =>
      _$AlumniJobsHandoffDtoSerializer();
}

class _$AlumniJobsHandoffDtoSerializer
    implements PrimitiveSerializer<AlumniJobsHandoffDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobsHandoffDto,
    _$AlumniJobsHandoffDto,
  ];

  @override
  final String wireName = r'AlumniJobsHandoffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobsHandoffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobsHandoffDto object, {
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
    required AlumniJobsHandoffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  AlumniJobsHandoffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobsHandoffDtoBuilder();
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
