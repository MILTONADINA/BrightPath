//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_coverage_response_dto.g.dart';

/// StatementCoverageResponseDto
///
/// Properties:
/// * [capped]
/// * [estimated]
@BuiltValue()
abstract class StatementCoverageResponseDto
    implements
        Built<
          StatementCoverageResponseDto,
          StatementCoverageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'capped')
  bool get capped;

  @BuiltValueField(wireName: r'estimated')
  bool get estimated;

  StatementCoverageResponseDto._();

  factory StatementCoverageResponseDto([
    void updates(StatementCoverageResponseDtoBuilder b),
  ]) = _$StatementCoverageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementCoverageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementCoverageResponseDto> get serializer =>
      _$StatementCoverageResponseDtoSerializer();
}

class _$StatementCoverageResponseDtoSerializer
    implements PrimitiveSerializer<StatementCoverageResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementCoverageResponseDto,
    _$StatementCoverageResponseDto,
  ];

  @override
  final String wireName = r'StatementCoverageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementCoverageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capped';
    yield serializers.serialize(
      object.capped,
      specifiedType: const FullType(bool),
    );
    yield r'estimated';
    yield serializers.serialize(
      object.estimated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementCoverageResponseDto object, {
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
    required StatementCoverageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capped':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.capped = valueDes;
          break;
        case r'estimated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.estimated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementCoverageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementCoverageResponseDtoBuilder();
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
