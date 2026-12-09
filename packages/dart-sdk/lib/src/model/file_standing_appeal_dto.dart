//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_standing_appeal_dto.g.dart';

/// FileStandingAppealDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [deadlineExceptionReason] - Recorded exception reason; required when filed after the appeal deadline
@BuiltValue()
abstract class FileStandingAppealDto
    implements Built<FileStandingAppealDto, FileStandingAppealDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Recorded exception reason; required when filed after the appeal deadline
  @BuiltValueField(wireName: r'deadline_exception_reason')
  String? get deadlineExceptionReason;

  FileStandingAppealDto._();

  factory FileStandingAppealDto([
    void updates(FileStandingAppealDtoBuilder b),
  ]) = _$FileStandingAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileStandingAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileStandingAppealDto> get serializer =>
      _$FileStandingAppealDtoSerializer();
}

class _$FileStandingAppealDtoSerializer
    implements PrimitiveSerializer<FileStandingAppealDto> {
  @override
  final Iterable<Type> types = const [
    FileStandingAppealDto,
    _$FileStandingAppealDto,
  ];

  @override
  final String wireName = r'FileStandingAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileStandingAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.deadlineExceptionReason != null) {
      yield r'deadline_exception_reason';
      yield serializers.serialize(
        object.deadlineExceptionReason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FileStandingAppealDto object, {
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
    required FileStandingAppealDtoBuilder result,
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
        case r'deadline_exception_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deadlineExceptionReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileStandingAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileStandingAppealDtoBuilder();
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
