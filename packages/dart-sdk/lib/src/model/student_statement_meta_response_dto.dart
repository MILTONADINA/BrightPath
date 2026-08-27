//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_meta_response_dto.g.dart';

/// StudentStatementMetaResponseDto
///
/// Properties:
/// * [invoiceCount]
/// * [paymentCount]
/// * [complete]
@BuiltValue()
abstract class StudentStatementMetaResponseDto
    implements
        Built<
          StudentStatementMetaResponseDto,
          StudentStatementMetaResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoiceCount')
  int get invoiceCount;

  @BuiltValueField(wireName: r'paymentCount')
  int get paymentCount;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  StudentStatementMetaResponseDto._();

  factory StudentStatementMetaResponseDto([
    void updates(StudentStatementMetaResponseDtoBuilder b),
  ]) = _$StudentStatementMetaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementMetaResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementMetaResponseDto> get serializer =>
      _$StudentStatementMetaResponseDtoSerializer();
}

class _$StudentStatementMetaResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementMetaResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementMetaResponseDto,
    _$StudentStatementMetaResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementMetaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementMetaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceCount';
    yield serializers.serialize(
      object.invoiceCount,
      specifiedType: const FullType(int),
    );
    yield r'paymentCount';
    yield serializers.serialize(
      object.paymentCount,
      specifiedType: const FullType(int),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementMetaResponseDto object, {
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
    required StudentStatementMetaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.invoiceCount = valueDes;
          break;
        case r'paymentCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.paymentCount = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatementMetaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementMetaResponseDtoBuilder();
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
