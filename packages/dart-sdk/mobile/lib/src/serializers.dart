//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_import

import 'package:one_of_serializer/any_of_serializer.dart';
import 'package:one_of_serializer/one_of_serializer.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:built_value/standard_json_plugin.dart';
import 'package:built_value/iso_8601_date_time_serializer.dart';
import 'package:brightpath_mobile_api/src/date_serializer.dart';
import 'package:brightpath_mobile_api/src/model/date.dart';

import 'package:brightpath_mobile_api/src/model/app_role.dart';
import 'package:brightpath_mobile_api/src/model/attendance_commit_read_controller_committed200_response.dart';
import 'package:brightpath_mobile_api/src/model/attendance_commit_view_dto.dart';
import 'package:brightpath_mobile_api/src/model/attendance_configured_commit_controller_commit201_response.dart';
import 'package:brightpath_mobile_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_mobile_api/src/model/commit_configured_session_dto.dart';
import 'package:brightpath_mobile_api/src/model/commit_mark_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_actor_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_mark_history_entry_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_mark_version_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_mark_version_page_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_session_view_dto.dart';
import 'package:brightpath_mobile_api/src/model/create_grade_dto.dart';
import 'package:brightpath_mobile_api/src/model/event_feed_item_dto.dart';
import 'package:brightpath_mobile_api/src/model/event_feed_response_dto.dart';
import 'package:brightpath_mobile_api/src/model/events_controller_list200_response.dart';
import 'package:brightpath_mobile_api/src/model/native_bind_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_bind_response_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_capture_lease_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_logout_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_revocation_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_revocation_response_dto.dart';
import 'package:brightpath_mobile_api/src/model/native_session_controller_bind200_response.dart';
import 'package:brightpath_mobile_api/src/model/native_session_controller_logout200_response.dart';
import 'package:brightpath_mobile_api/src/model/notification_controller_get_notifications200_response.dart';
import 'package:brightpath_mobile_api/src/model/notification_controller_get_unread_count200_response.dart';
import 'package:brightpath_mobile_api/src/model/notification_inbox_item_dto.dart';
import 'package:brightpath_mobile_api/src/model/notification_inbox_meta_dto.dart';
import 'package:brightpath_mobile_api/src/model/notification_inbox_page_dto.dart';
import 'package:brightpath_mobile_api/src/model/notification_read_receipt_dto.dart';
import 'package:brightpath_mobile_api/src/model/notification_route_dto.dart';
import 'package:brightpath_mobile_api/src/model/notification_unread_count_dto.dart';
import 'package:brightpath_mobile_api/src/model/page_meta_dto.dart';

part 'serializers.g.dart';

@SerializersFor([
  AppRole,
  AttendanceCommitReadControllerCommitted200Response,
  AttendanceCommitViewDto,
  AttendanceConfiguredCommitControllerCommit201Response,
  BrightPathResponseMeta,
  CommitConfiguredSessionDto,
  CommitMarkDto,
  CommittedActorDto,
  CommittedMarkHistoryEntryDto,
  CommittedMarkVersionDto,
  CommittedMarkVersionPageDto,
  CommittedSessionViewDto,
  CreateGradeDto,
  EventFeedItemDto,
  EventFeedResponseDto,
  EventsControllerList200Response,
  NativeBindDto,
  NativeBindResponseDto,
  NativeCaptureLeaseDto,
  NativeLogoutDto,
  NativeRevocationDto,
  NativeRevocationResponseDto,
  NativeSessionControllerBind200Response,
  NativeSessionControllerLogout200Response,
  NotificationControllerGetNotifications200Response,
  NotificationControllerGetUnreadCount200Response,
  NotificationInboxItemDto,
  NotificationInboxMetaDto,
  NotificationInboxPageDto,
  NotificationReadReceiptDto,
  NotificationRouteDto,
  NotificationUnreadCountDto,
  PageMetaDto,
])
Serializers serializers = (_$serializers.toBuilder()
      ..addBuilderFactory(
        const FullType(BuiltList, [FullType(CreateGradeDto)]),
        () => ListBuilder<CreateGradeDto>(),
      )
      ..add(const OneOfSerializer())
      ..add(const AnyOfSerializer())
      ..add(const DateSerializer())
      ..add(Iso8601DateTimeSerializer()))
    .build();

Serializers standardSerializers =
    (serializers.toBuilder()..addPlugin(StandardJsonPlugin())).build();
