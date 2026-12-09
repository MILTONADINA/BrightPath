//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_withdraw_grade_dto.g.dart';

/// AcademicPublicationWithdrawGradeDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [notice] - Staff-facing withdrawal notice text
@BuiltValue()
abstract class AcademicPublicationWithdrawGradeDto
    implements
        Built<
          AcademicPublicationWithdrawGradeDto,
          AcademicPublicationWithdrawGradeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Staff-facing withdrawal notice text
  @BuiltValueField(wireName: r'notice')
  String get notice;

  AcademicPublicationWithdrawGradeDto._();

  factory AcademicPublicationWithdrawGradeDto([
    void updates(AcademicPublicationWithdrawGradeDtoBuilder b),
  ]) = _$AcademicPublicationWithdrawGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationWithdrawGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationWithdrawGradeDto> get serializer =>
      _$AcademicPublicationWithdrawGradeDtoSerializer();
}

class _$AcademicPublicationWithdrawGradeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationWithdrawGradeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationWithdrawGradeDto,
    _$AcademicPublicationWithdrawGradeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationWithdrawGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationWithdrawGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationWithdrawGradeDto object, {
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
    required AcademicPublicationWithdrawGradeDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationWithdrawGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationWithdrawGradeDtoBuilder();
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
