//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_cancel_session_dto.g.dart';

/// CounselingCancelSessionDto
///
/// Properties:
/// * [reason] - Reason for cancellation (audit only).
@BuiltValue()
abstract class CounselingCancelSessionDto
    implements
        Built<CounselingCancelSessionDto, CounselingCancelSessionDtoBuilder> {
  /// Reason for cancellation (audit only).
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  CounselingCancelSessionDto._();

  factory CounselingCancelSessionDto([
    void updates(CounselingCancelSessionDtoBuilder b),
  ]) = _$CounselingCancelSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingCancelSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingCancelSessionDto> get serializer =>
      _$CounselingCancelSessionDtoSerializer();
}

class _$CounselingCancelSessionDtoSerializer
    implements PrimitiveSerializer<CounselingCancelSessionDto> {
  @override
  final Iterable<Type> types = const [
    CounselingCancelSessionDto,
    _$CounselingCancelSessionDto,
  ];

  @override
  final String wireName = r'CounselingCancelSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingCancelSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingCancelSessionDto object, {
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
    required CounselingCancelSessionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingCancelSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingCancelSessionDtoBuilder();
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
