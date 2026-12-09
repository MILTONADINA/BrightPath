//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_submission_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_submission_page_dto.g.dart';

/// ProviderDataExchangeSubmissionPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ProviderDataExchangeSubmissionPageDto
    implements
        Built<
          ProviderDataExchangeSubmissionPageDto,
          ProviderDataExchangeSubmissionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProviderDataExchangeSubmissionSummaryDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProviderDataExchangeSubmissionPageDto._();

  factory ProviderDataExchangeSubmissionPageDto([
    void updates(ProviderDataExchangeSubmissionPageDtoBuilder b),
  ]) = _$ProviderDataExchangeSubmissionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeSubmissionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeSubmissionPageDto> get serializer =>
      _$ProviderDataExchangeSubmissionPageDtoSerializer();
}

class _$ProviderDataExchangeSubmissionPageDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeSubmissionPageDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeSubmissionPageDto,
    _$ProviderDataExchangeSubmissionPageDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeSubmissionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeSubmissionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeSubmissionSummaryDto),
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
    ProviderDataExchangeSubmissionPageDto object, {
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
    required ProviderDataExchangeSubmissionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeSubmissionSummaryDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeSubmissionSummaryDto>;
          result.items.replace(valueDes);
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
  ProviderDataExchangeSubmissionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeSubmissionPageDtoBuilder();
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
