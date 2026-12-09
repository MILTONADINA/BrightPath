//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_grade_dto.g.dart';

/// ApproveGradeDto
///
/// Properties:
/// * [approved] - Whether to approve or reject
/// * [notes] - Reviewer notes
@BuiltValue()
abstract class ApproveGradeDto
    implements Built<ApproveGradeDto, ApproveGradeDtoBuilder> {
  /// Whether to approve or reject
  @BuiltValueField(wireName: r'approved')
  bool get approved;

  /// Reviewer notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  ApproveGradeDto._();

  factory ApproveGradeDto([void updates(ApproveGradeDtoBuilder b)]) =
      _$ApproveGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveGradeDto> get serializer =>
      _$ApproveGradeDtoSerializer();
}

class _$ApproveGradeDtoSerializer
    implements PrimitiveSerializer<ApproveGradeDto> {
  @override
  final Iterable<Type> types = const [ApproveGradeDto, _$ApproveGradeDto];

  @override
  final String wireName = r'ApproveGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approved';
    yield serializers.serialize(
      object.approved,
      specifiedType: const FullType(bool),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveGradeDto object, {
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
    required ApproveGradeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.approved = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveGradeDtoBuilder();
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
