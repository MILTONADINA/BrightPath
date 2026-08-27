//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_statement_snapshot_response_dto.dart';
import 'package:brightpath_api/src/model/student_statement_meta_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_response_dto.g.dart';

/// StudentStatementResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentStatementResponseDto
    implements
        Built<StudentStatementResponseDto, StudentStatementResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  StudentStatementSnapshotResponseDto get data;

  @BuiltValueField(wireName: r'meta')
  StudentStatementMetaResponseDto get meta;

  StudentStatementResponseDto._();

  factory StudentStatementResponseDto([
    void updates(StudentStatementResponseDtoBuilder b),
  ]) = _$StudentStatementResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementResponseDto> get serializer =>
      _$StudentStatementResponseDtoSerializer();
}

class _$StudentStatementResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementResponseDto,
    _$StudentStatementResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(StudentStatementSnapshotResponseDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentStatementMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementResponseDto object, {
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
    required StudentStatementResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentStatementSnapshotResponseDto,
                    ),
                  )
                  as StudentStatementSnapshotResponseDto;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentStatementMetaResponseDto,
                    ),
                  )
                  as StudentStatementMetaResponseDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatementResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementResponseDtoBuilder();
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
