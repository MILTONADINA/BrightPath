//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_lead_follow_up_history_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/admissions_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_follow_up_history_page_dto.g.dart';

/// AdmissionsLeadFollowUpHistoryPageDto
///
/// Properties:
/// * [data]
/// * [optedOut] - True when any recorded attempt is OPT_OUT
/// * [meta]
@BuiltValue()
abstract class AdmissionsLeadFollowUpHistoryPageDto
    implements
        Built<
          AdmissionsLeadFollowUpHistoryPageDto,
          AdmissionsLeadFollowUpHistoryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AdmissionsLeadFollowUpHistoryItemDto> get data;

  /// True when any recorded attempt is OPT_OUT
  @BuiltValueField(wireName: r'opted_out')
  bool get optedOut;

  @BuiltValueField(wireName: r'meta')
  AdmissionsPageMetaDto get meta;

  AdmissionsLeadFollowUpHistoryPageDto._();

  factory AdmissionsLeadFollowUpHistoryPageDto([
    void updates(AdmissionsLeadFollowUpHistoryPageDtoBuilder b),
  ]) = _$AdmissionsLeadFollowUpHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadFollowUpHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadFollowUpHistoryPageDto> get serializer =>
      _$AdmissionsLeadFollowUpHistoryPageDtoSerializer();
}

class _$AdmissionsLeadFollowUpHistoryPageDtoSerializer
    implements PrimitiveSerializer<AdmissionsLeadFollowUpHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadFollowUpHistoryPageDto,
    _$AdmissionsLeadFollowUpHistoryPageDto,
  ];

  @override
  final String wireName = r'AdmissionsLeadFollowUpHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadFollowUpHistoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsLeadFollowUpHistoryItemDto),
      ]),
    );
    yield r'opted_out';
    yield serializers.serialize(
      object.optedOut,
      specifiedType: const FullType(bool),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AdmissionsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadFollowUpHistoryPageDto object, {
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
    required AdmissionsLeadFollowUpHistoryPageDtoBuilder result,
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
                      FullType(AdmissionsLeadFollowUpHistoryItemDto),
                    ]),
                  )
                  as BuiltList<AdmissionsLeadFollowUpHistoryItemDto>;
          result.data.replace(valueDes);
          break;
        case r'opted_out':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.optedOut = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdmissionsPageMetaDto),
                  )
                  as AdmissionsPageMetaDto;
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
  AdmissionsLeadFollowUpHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadFollowUpHistoryPageDtoBuilder();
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
