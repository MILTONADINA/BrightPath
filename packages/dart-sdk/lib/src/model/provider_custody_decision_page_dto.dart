//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_custody_decision_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_decision_page_dto.g.dart';

/// ProviderCustodyDecisionPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class ProviderCustodyDecisionPageDto
    implements
        Built<
          ProviderCustodyDecisionPageDto,
          ProviderCustodyDecisionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<ProviderCustodyDecisionViewDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProviderCustodyDecisionPageDto._();

  factory ProviderCustodyDecisionPageDto([
    void updates(ProviderCustodyDecisionPageDtoBuilder b),
  ]) = _$ProviderCustodyDecisionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyDecisionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyDecisionPageDto> get serializer =>
      _$ProviderCustodyDecisionPageDtoSerializer();
}

class _$ProviderCustodyDecisionPageDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyDecisionPageDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyDecisionPageDto,
    _$ProviderCustodyDecisionPageDto,
  ];

  @override
  final String wireName = r'ProviderCustodyDecisionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyDecisionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderCustodyDecisionViewDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyDecisionPageDto object, {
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
    required ProviderCustodyDecisionPageDtoBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderCustodyDecisionViewDto),
                    ]),
                  )
                  as BuiltList<ProviderCustodyDecisionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyDecisionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyDecisionPageDtoBuilder();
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
