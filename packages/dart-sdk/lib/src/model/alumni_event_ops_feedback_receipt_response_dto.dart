//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_feedback_receipt_response_dto.g.dart';

/// AlumniEventOpsFeedbackReceiptResponseDto
///
/// Properties:
/// * [id]
/// * [eventId]
/// * [version] - Retained response version
/// * [receiptId] - Receipt for the one submission under this grant
/// * [audience] - Audience recorded on the effective grant
/// * [submittedAt]
@BuiltValue()
abstract class AlumniEventOpsFeedbackReceiptResponseDto
    implements
        Built<
          AlumniEventOpsFeedbackReceiptResponseDto,
          AlumniEventOpsFeedbackReceiptResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  /// Retained response version
  @BuiltValueField(wireName: r'version')
  num get version;

  /// Receipt for the one submission under this grant
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  /// Audience recorded on the effective grant
  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'submitted_at')
  DateTime get submittedAt;

  AlumniEventOpsFeedbackReceiptResponseDto._();

  factory AlumniEventOpsFeedbackReceiptResponseDto([
    void updates(AlumniEventOpsFeedbackReceiptResponseDtoBuilder b),
  ]) = _$AlumniEventOpsFeedbackReceiptResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsFeedbackReceiptResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsFeedbackReceiptResponseDto> get serializer =>
      _$AlumniEventOpsFeedbackReceiptResponseDtoSerializer();
}

class _$AlumniEventOpsFeedbackReceiptResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsFeedbackReceiptResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsFeedbackReceiptResponseDto,
    _$AlumniEventOpsFeedbackReceiptResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsFeedbackReceiptResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsFeedbackReceiptResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'submitted_at';
    yield serializers.serialize(
      object.submittedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsFeedbackReceiptResponseDto object, {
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
    required AlumniEventOpsFeedbackReceiptResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'submitted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.submittedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsFeedbackReceiptResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsFeedbackReceiptResponseDtoBuilder();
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
