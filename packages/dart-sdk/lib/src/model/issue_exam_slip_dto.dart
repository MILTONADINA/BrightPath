//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_exam_slip_dto.g.dart';

/// IssueExamSlipDto
///
/// Properties:
/// * [intentId] - Client idempotency key; a replay returns the original slip
@BuiltValue()
abstract class IssueExamSlipDto
    implements Built<IssueExamSlipDto, IssueExamSlipDtoBuilder> {
  /// Client idempotency key; a replay returns the original slip
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  IssueExamSlipDto._();

  factory IssueExamSlipDto([void updates(IssueExamSlipDtoBuilder b)]) =
      _$IssueExamSlipDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueExamSlipDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueExamSlipDto> get serializer =>
      _$IssueExamSlipDtoSerializer();
}

class _$IssueExamSlipDtoSerializer
    implements PrimitiveSerializer<IssueExamSlipDto> {
  @override
  final Iterable<Type> types = const [IssueExamSlipDto, _$IssueExamSlipDto];

  @override
  final String wireName = r'IssueExamSlipDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueExamSlipDto object, {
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
    IssueExamSlipDto object, {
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
    required IssueExamSlipDtoBuilder result,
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
  IssueExamSlipDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueExamSlipDtoBuilder();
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
