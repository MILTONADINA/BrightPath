//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'import_log_dto.g.dart';

/// ImportLogDto
///
/// Properties:
/// * [jobId] - Server-issued durable import job ID
@BuiltValue()
abstract class ImportLogDto
    implements Built<ImportLogDto, ImportLogDtoBuilder> {
  /// Server-issued durable import job ID
  @BuiltValueField(wireName: r'job_id')
  String get jobId;

  ImportLogDto._();

  factory ImportLogDto([void updates(ImportLogDtoBuilder b)]) = _$ImportLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImportLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImportLogDto> get serializer => _$ImportLogDtoSerializer();
}

class _$ImportLogDtoSerializer implements PrimitiveSerializer<ImportLogDto> {
  @override
  final Iterable<Type> types = const [ImportLogDto, _$ImportLogDto];

  @override
  final String wireName = r'ImportLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImportLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'job_id';
    yield serializers.serialize(
      object.jobId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ImportLogDto object, {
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
    required ImportLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'job_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jobId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ImportLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImportLogDtoBuilder();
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
